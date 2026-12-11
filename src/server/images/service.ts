import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { UserError } from "@/server/action-result";
import { derivedPrefix, originalKey } from "@/lib/images";
import { MIME_EXTENSION, type AcceptedMime } from "@/lib/validation/upload";
import type { ImageMetaInput } from "@/lib/validation/content";
import { storage } from "@/server/storage";
import { assertSameSet } from "@/server/categories/service";

/** Validez de las URLs de subida firmadas. */
export const UPLOAD_URL_TTL_SECONDS = 10 * 60;

const newId = () => randomUUID().replace(/-/g, "");

type FileDecl = { name: string; type: AcceptedMime; size: number };

/**
 * Registra las fotos (estado UPLOADING) y devuelve una URL firmada por archivo.
 * El navegador sube directamente al almacenamiento: el servidor no toca los bytes.
 */
export async function createUploads(galleryId: string, files: FileDecl[]) {
  const gallery = await db.gallery.findUnique({ where: { id: galleryId }, select: { id: true } });
  if (!gallery) throw new UserError("La galería no existe.");

  const last = await db.image.aggregate({ where: { galleryId }, _max: { position: true } });
  let position = (last._max.position ?? -1) + 1;

  const rows = files.map((f) => {
    const id = newId();
    return {
      id,
      galleryId,
      status: "UPLOADING" as const,
      originalKey: originalKey(id, 1, MIME_EXTENSION[f.type]),
      originalFilename: f.name.slice(0, 255),
      mimeType: f.type,
      sizeBytes: f.size,
      // Texto alternativo inicial a partir del nombre del archivo (editable después)
      alt: altFromFilename(f.name),
      position: position++,
    };
  });
  await db.image.createMany({ data: rows });

  const store = storage();
  return Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      name: r.originalFilename,
      upload: await store.presignUpload(r.originalKey, r.mimeType, r.sizeBytes, UPLOAD_URL_TTL_SECONDS),
    })),
  );
}

/** Nueva URL firmada para reintentar una subida que caducó o falló. */
export async function renewUpload(imageId: string) {
  const img = await db.image.findUnique({ where: { id: imageId } });
  if (!img || img.status === "READY" || img.status === "PROCESSING") throw new UserError("Esta foto no admite reintento.");
  await db.image.update({ where: { id: imageId }, data: { status: "UPLOADING", error: null } });
  return storage().presignUpload(img.originalKey, img.mimeType, img.sizeBytes, UPLOAD_URL_TTL_SECONDS);
}

export async function prepareReplacement(imageId: string, file: FileDecl) {
  const img = await db.image.findUnique({ where: { id: imageId } });
  if (!img) throw new UserError("La foto no existe.");
  if (img.status !== "READY") throw new UserError("Solo se pueden sustituir fotos ya procesadas.");
  const key = originalKey(imageId, img.version + 1, MIME_EXTENSION[file.type]);
  await db.image.update({
    where: { id: imageId },
    data: { pendingKey: key, pendingMimeType: file.type, pendingSizeBytes: file.size, pendingFilename: file.name.slice(0, 255), pendingAt: new Date() },
  });
  return storage().presignUpload(key, file.type, file.size, UPLOAD_URL_TTL_SECONDS);
}

export function altFromFilename(name: string) {
  const base = name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
  // Los nombres de cámara (IMG 1234, DSC 0001…) no describen nada: mejor vacío
  if (/^(img|dsc|dscf|dsc_|_mg|p|pxl|photo|foto)?\s*\d+$/i.test(base)) return "";
  return base.slice(0, 200);
}

export async function listGalleryImages(galleryId: string) {
  return db.image.findMany({
    where: { galleryId },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: {
      id: true,
      status: true,
      version: true,
      widths: true,
      width: true,
      height: true,
      blurDataUrl: true,
      title: true,
      alt: true,
      description: true,
      featured: true,
      originalFilename: true,
      sizeBytes: true,
      error: true,
      pendingKey: true,
    },
  });
}

export async function updateImageMeta(id: string, input: ImageMetaInput) {
  const current = await db.image.findUnique({ where: { id }, select: { featured: true } });
  if (!current) throw new UserError("La foto no existe.");
  const data: Record<string, unknown> = { title: input.title, alt: input.alt, description: input.description, featured: input.featured };
  if (input.featured && !current.featured) data.featuredPosition = await nextFeaturedPosition();
  if (!input.featured) data.featuredPosition = null;
  await db.image.update({ where: { id }, data });
}

async function nextFeaturedPosition() {
  const last = await db.image.aggregate({ where: { featured: true }, _max: { featuredPosition: true } });
  return (last._max.featuredPosition ?? -1) + 1;
}

export async function setFeatured(ids: string[], featured: boolean) {
  if (featured) {
    const start = await nextFeaturedPosition();
    const targets = await db.image.findMany({ where: { id: { in: ids }, featured: false }, select: { id: true } });
    await db.$transaction(
      targets.map((t, i) => db.image.update({ where: { id: t.id }, data: { featured: true, featuredPosition: start + i } })),
    );
  } else {
    await db.image.updateMany({ where: { id: { in: ids } }, data: { featured: false, featuredPosition: null } });
  }
}

export async function reorderImages(galleryId: string, ids: string[]) {
  const existing = await db.image.findMany({ where: { galleryId }, select: { id: true } });
  assertSameSet(ids, existing.map((i) => i.id));
  // Una sola sentencia SQL con unnest: rápido incluso con miles de fotos
  await db.$executeRaw`
    UPDATE image SET position = data.pos, "updatedAt" = now()
    FROM (SELECT unnest(${ids}::text[]) AS id, generate_series(0, ${ids.length - 1}) AS pos) AS data
    WHERE image.id = data.id AND image."galleryId" = ${galleryId}`;
}

export async function reorderFeatured(ids: string[]) {
  const existing = await db.image.findMany({ where: { featured: true }, select: { id: true } });
  assertSameSet(ids, existing.map((i) => i.id));
  await db.$transaction(ids.map((id, featuredPosition) => db.image.update({ where: { id }, data: { featuredPosition } })));
}

export async function moveImages(imageIds: string[], targetGalleryId: string) {
  const target = await db.gallery.findUnique({ where: { id: targetGalleryId }, select: { id: true } });
  if (!target) throw new UserError("La galería de destino no existe.");
  const last = await db.image.aggregate({ where: { galleryId: targetGalleryId }, _max: { position: true } });
  const start = (last._max.position ?? -1) + 1;
  const sources = await db.image.findMany({ where: { id: { in: imageIds } }, select: { id: true, galleryId: true } });
  await db.$transaction([
    ...sources.map((s, i) => db.image.update({ where: { id: s.id }, data: { galleryId: targetGalleryId, position: start + i } })),
    // Si alguna era portada de su galería de origen, se quita
    db.gallery.updateMany({ where: { coverImageId: { in: imageIds }, NOT: { id: targetGalleryId } }, data: { coverImageId: null } }),
  ]);
}

/** Borra fotos: base de datos y almacenamiento (original y derivados). */
export async function deleteImages(ids: string[]) {
  const images = await db.image.findMany({ where: { id: { in: ids } }, select: { id: true, version: true, originalKey: true, pendingKey: true } });
  if (!images.length) return 0;
  const found = images.map((i) => i.id);
  await db.$transaction([
    db.gallery.updateMany({ where: { coverImageId: { in: found } }, data: { coverImageId: null } }),
    db.category.updateMany({ where: { coverImageId: { in: found } }, data: { coverImageId: null } }),
    db.siteSettings.updateMany({ where: { aboutImageId: { in: found } }, data: { aboutImageId: null } }),
    db.image.deleteMany({ where: { id: { in: found } } }),
  ]);
  const store = storage();
  // El borrado de archivos no bloquea: si falla, los datos ya no apuntan a ellos.
  await Promise.allSettled([
    store.deleteKeys("originals", images.flatMap((i) => [i.originalKey, ...(i.pendingKey ? [i.pendingKey] : [])])),
    ...images.map((i) => store.deletePrefix("public", `derived/${i.id}/`)),
  ]);
  return images.length;
}

export async function deleteDerivedVersion(imageId: string, version: number) {
  await storage().deletePrefix("public", derivedPrefix(imageId, version));
}

// ── Portada ─────────────────────────────────────────────────

export async function setHeroSlides(imageIds: string[]) {
  const ready = await db.image.findMany({ where: { id: { in: imageIds }, status: "READY" }, select: { id: true } });
  if (ready.length !== new Set(imageIds).size) throw new UserError("Alguna foto no existe o no está lista.");
  await db.$transaction([
    db.heroSlide.deleteMany({}),
    db.heroSlide.createMany({ data: imageIds.map((imageId, position) => ({ imageId, position })) }),
  ]);
}

/** Limpieza de subidas abandonadas (estado UPLOADING más de 24 h) y sustituciones caducadas. */
export async function cleanupAbandonedUploads() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const stale = await db.image.findMany({ where: { status: "UPLOADING", createdAt: { lt: cutoff } }, select: { id: true } });
  const removed = await deleteImages(stale.map((s) => s.id));
  const pending = await db.image.findMany({ where: { pendingAt: { lt: cutoff } }, select: { id: true, pendingKey: true } });
  for (const p of pending) {
    if (p.pendingKey) await storage().deleteKeys("originals", [p.pendingKey]).catch(() => {});
    await db.image.update({
      where: { id: p.id },
      data: { pendingKey: null, pendingMimeType: null, pendingSizeBytes: null, pendingFilename: null, pendingAt: null },
    });
  }
  return { removedUploads: removed, clearedReplacements: pending.length };
}
