import "server-only";
import sharp, { type Metadata } from "sharp";
import { db } from "@/server/db";
import { derivedKey, derivedPrefix, widthsFor } from "@/lib/images";
import { storage } from "@/server/storage";
import { IMMUTABLE_CACHE } from "@/server/storage/types";

// Menos memoria en funciones serverless: sin caché interna y un hilo por foto.
sharp.cache(false);
sharp.concurrency(1);

/** Formatos reales aceptados (según el contenido del archivo, no la extensión). */
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp", "heif", "tiff"]);
/** Límite de píxeles: protege frente a "bombas de descompresión". 200 MP sobra para cualquier cámara actual. */
const MAX_INPUT_PIXELS = 200_000_000;
/**
 * Una foto en PROCESSING sin "latido" durante este tiempo se da por abandonada (p. ej. la
 * función se quedó sin memoria) y se puede volver a reclamar. Mientras se procesa, cada
 * tamaño terminado renueva el latido, así que una foto viva nunca llega a este límite.
 */
export const STALE_PROCESSING_MS = 2 * 60 * 1000;

/**
 * Procesar una foto grande ocupa cientos de MB. Vercel puede enviar varias peticiones a la
 * misma instancia, así que cada instancia procesa como máximo una foto a la vez: el resto
 * espera turno y, si la espera es larga, se responde "ocupado" para que el panel reintente.
 */
const MAX_PARALLEL = 1;
const MAX_QUEUE_WAIT_MS = 60_000;
let active = 0;
const waiting: (() => void)[] = [];

export class BusyError extends Error {}

export async function withProcessingSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_PARALLEL) {
    await new Promise<void>((resolve, reject) => {
      const wake = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        const i = waiting.indexOf(wake);
        if (i >= 0) waiting.splice(i, 1);
        reject(new BusyError("Procesando otras fotos; se reintentará."));
      }, MAX_QUEUE_WAIT_MS);
      waiting.push(wake);
    });
  }
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

export class ProcessingError extends Error {}

type Derived = { width: number; height: number; widths: number[]; blurDataUrl: string };

/**
 * Genera los derivados (AVIF + WebP en varios anchos y un placeholder) a partir de un original.
 * Se eliminan los metadatos (EXIF con GPS incluido) y se corrige la orientación.
 */
export async function generateDerivatives(
  imageId: string,
  version: number,
  original: Buffer,
  onProgress?: () => Promise<unknown>,
): Promise<Derived> {
  const input = sharp(original, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" });
  let meta: Metadata;
  try {
    meta = await input.metadata();
  } catch {
    throw new ProcessingError("El archivo no es una imagen válida o está dañado.");
  }
  if (!meta.format || !ACCEPTED_FORMATS.has(meta.format) || !meta.width || !meta.height) {
    throw new ProcessingError("Formato de imagen no admitido.");
  }
  // Dimensiones reales tras aplicar la orientación EXIF
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = rotated ? meta.height : meta.width;
  const height = rotated ? meta.width : meta.height;
  const widths = widthsFor(width);
  const store = storage();

  // Se decodifica el original UNA vez: versión maestra orientada y limitada al mayor ancho.
  // El resto de tamaños salen de ella (mucho más rápido que decodificar el JPEG cada vez).
  const master = await sharp(original, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
    .rotate()
    .resize({ width: Math.max(...widths), withoutEnlargement: true })
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const fromMaster = () => sharp(master.data, { raw: master.info });

  for (const w of widths) {
    // Un formato cada vez (no en paralelo): menos memoria en pico con fotos grandes.
    // effort 2: mismo tamaño de archivo que effort 4 en nuestras pruebas y ~15 veces más rápido
    const avif = await fromMaster().resize({ width: w, withoutEnlargement: true }).avif({ quality: w >= 2400 ? 50 : 55, effort: 2 }).toBuffer();
    await store.putObject("public", derivedKey(imageId, version, w, "avif"), avif, "image/avif", IMMUTABLE_CACHE);
    const webp = await fromMaster().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80, effort: 4 }).toBuffer();
    await store.putObject("public", derivedKey(imageId, version, w, "webp"), webp, "image/webp", IMMUTABLE_CACHE);
    await onProgress?.();
  }

  const blur = await fromMaster().resize({ width: 24 }).webp({ quality: 40 }).toBuffer();

  return { width, height, widths, blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}` };
}

export type ProcessOutcome = { status: "READY" | "FAILED" | "PROCESSING"; error?: string };

/**
 * Procesa una foto recién subida. Idempotente y a prueba de dobles llamadas:
 * solo una invocación "reclama" la foto para procesarla.
 */
export async function processUploadedImage(imageId: string): Promise<ProcessOutcome> {
  const image = await db.image.findUnique({ where: { id: imageId } });
  if (!image) throw new ProcessingError("La foto no existe.");
  if (image.status === "READY") return { status: "READY" };

  const claimed = await db.image.updateMany({
    where: {
      id: imageId,
      OR: [
        { status: { in: ["UPLOADING", "FAILED"] } },
        { status: "PROCESSING", updatedAt: { lt: new Date(Date.now() - STALE_PROCESSING_MS) } },
      ],
    },
    data: { status: "PROCESSING", error: null },
  });
  if (claimed.count === 0) return { status: "PROCESSING" };

  try {
    const store = storage();
    const head = await store.head("originals", image.originalKey);
    if (!head) throw new ProcessingError("El archivo no llegó a subirse. Vuelve a intentarlo.");
    if (head.size !== image.sizeBytes) throw new ProcessingError("El tamaño del archivo subido no coincide con el declarado.");

    const original = await store.getObject("originals", image.originalKey);
    // Latido: renueva updatedAt tras cada tamaño para que la foto no parezca abandonada
    const heartbeat = () => db.image.update({ where: { id: image.id }, data: { status: "PROCESSING" } });
    const d = await generateDerivatives(image.id, image.version, original, heartbeat);
    await db.image.update({
      where: { id: image.id },
      data: { status: "READY", width: d.width, height: d.height, widths: d.widths, blurDataUrl: d.blurDataUrl, error: null },
    });
    return { status: "READY" };
  } catch (err) {
    const message = err instanceof ProcessingError ? err.message : "Error interno al procesar la foto.";
    if (!(err instanceof ProcessingError)) console.error("[procesado]", imageId, err);
    await db.image.update({ where: { id: image.id }, data: { status: "FAILED", error: message } });
    // Limpia derivados a medias
    await storage().deletePrefix("public", derivedPrefix(image.id, image.version)).catch(() => {});
    return { status: "FAILED", error: message };
  }
}

/**
 * Completa la sustitución de una foto: procesa la versión nueva mientras la actual sigue
 * publicada; solo al terminar se cambia y se borra la anterior.
 */
export async function processReplacement(imageId: string): Promise<ProcessOutcome> {
  const image = await db.image.findUnique({ where: { id: imageId } });
  if (!image || !image.pendingKey || !image.pendingSizeBytes || !image.pendingMimeType) {
    throw new ProcessingError("No hay ninguna sustitución pendiente para esta foto.");
  }
  const store = storage();
  const newVersion = image.version + 1;
  try {
    const head = await store.head("originals", image.pendingKey);
    if (!head) throw new ProcessingError("El archivo no llegó a subirse. Vuelve a intentarlo.");
    if (head.size !== image.pendingSizeBytes) throw new ProcessingError("El tamaño del archivo subido no coincide con el declarado.");
    const original = await store.getObject("originals", image.pendingKey);
    const d = await generateDerivatives(image.id, newVersion, original);

    const updated = await db.image.updateMany({
      where: { id: image.id, version: image.version, pendingKey: image.pendingKey },
      data: {
        version: newVersion,
        originalKey: image.pendingKey,
        mimeType: image.pendingMimeType,
        sizeBytes: image.pendingSizeBytes,
        originalFilename: image.pendingFilename ?? image.originalFilename,
        width: d.width,
        height: d.height,
        widths: d.widths,
        blurDataUrl: d.blurDataUrl,
        status: "READY",
        error: null,
        pendingKey: null,
        pendingMimeType: null,
        pendingSizeBytes: null,
        pendingFilename: null,
        pendingAt: null,
      },
    });
    if (updated.count === 0) throw new ProcessingError("La foto cambió mientras se procesaba. Vuelve a intentarlo.");

    // La versión anterior ya no se usa: se borra (original y derivados)
    await Promise.all([
      store.deleteKeys("originals", [image.originalKey]),
      store.deletePrefix("public", derivedPrefix(image.id, image.version)),
    ]).catch((e) => console.error("[sustitución] limpieza", e));
    return { status: "READY" };
  } catch (err) {
    const message = err instanceof ProcessingError ? err.message : "Error interno al procesar la foto.";
    if (!(err instanceof ProcessingError)) console.error("[sustitución]", imageId, err);
    await store.deletePrefix("public", derivedPrefix(image.id, newVersion)).catch(() => {});
    await store.deleteKeys("originals", [image.pendingKey]).catch(() => {});
    await db.image.update({
      where: { id: image.id },
      data: { pendingKey: null, pendingMimeType: null, pendingSizeBytes: null, pendingFilename: null, pendingAt: null },
    });
    return { status: "FAILED", error: message };
  }
}
