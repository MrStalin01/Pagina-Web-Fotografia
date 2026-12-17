"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  formatBytes,
  putWithProgress,
  runWithConcurrency,
  sleep,
  UploadHttpError,
  withRetry,
  type PresignedUpload,
} from "@/lib/upload-client";
import { ACCEPTED_MIME_TYPES, SIGN_CHUNK_SIZE } from "@/lib/validation/upload";
import { deleteImagesAction } from "@/server/images/actions";

type Status = "queued" | "signing" | "uploading" | "processing" | "done" | "error" | "cancelled";

type Item = {
  key: string;
  file: File;
  status: Status;
  progress: number;
  imageId?: string;
  upload?: PresignedUpload;
  error?: string;
  /** Falló el procesado (no la subida): se puede reprocesar sin volver a subir. */
  processFailed?: boolean;
};

const UPLOAD_CONCURRENCY = 3;
const PROCESS_CONCURRENCY = 2;

const STATUS_LABEL: Record<Status, string> = {
  queued: "En cola",
  signing: "Preparando",
  uploading: "Subiendo",
  processing: "Optimizando",
  done: "Lista",
  error: "Error",
  cancelled: "Cancelada",
};

class ApiHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiHttpError(0, "Sin conexión con el servidor");
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiHttpError(res.status, data.error ?? `Error ${res.status}`);
  return data;
}

/** Cortes de red, servidor ocupado o reiniciado: merece la pena reintentar. */
const isTransient = (e: unknown) => e instanceof ApiHttpError && (e.status === 0 || e.status === 429 || e.status >= 500);

/** Tiempo máximo que el panel espera a que una foto termine de optimizarse. */
const PROCESS_DEADLINE_MS = 9 * 60 * 1000;
const INTERNAL_ERROR = "Error interno al procesar la foto.";

/**
 * Subida múltiple directa al almacenamiento:
 * 1) el servidor firma URLs en lotes de 10, 2) el navegador sube 3 a la vez con progreso
 * y reintentos, 3) cada foto subida se procesa (2 a la vez) para generar sus versiones,
 * reintentando automáticamente si el servidor está ocupado o falla de forma pasajera.
 */
export function Uploader({ galleryId, maxBytes, maxFiles }: { galleryId: string; maxBytes: number; maxFiles: number }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const controllers = useRef(new Map<string, AbortController>());
  /** Fotos canceladas antes de empezar a subir (se consultan desde las tareas en curso). */
  const cancelledKeys = useRef(new Set<string>());

  const patch = useCallback((key: string, p: Partial<Item>) => {
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...p } : i)));
  }, []);

  // Aviso al salir de la página con subidas en curso
  useEffect(() => {
    if (!running) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [running]);

  /**
   * Pide al servidor que optimice la foto y no se da por vencido ante fallos pasajeros:
   * si el servidor está ocupado, se reinicia o la foto sigue procesándose en otra petición,
   * espera y vuelve a preguntar hasta que la foto quede lista (o falle de verdad).
   */
  const processOne = useCallback(
    async (item: Item) => {
      patch(item.key, { status: "processing", error: undefined, processFailed: false });
      const deadline = Date.now() + PROCESS_DEADLINE_MS;
      let transientFailures = 0;
      let internalRetries = 0;
      let lastError = "No se pudo procesar";
      while (Date.now() < deadline) {
        let waitMs: number;
        try {
          const r = await postJson<{ status: string; error?: string }>(`/api/uploads/${item.imageId}/process`, {});
          if (r.status === "READY") {
            patch(item.key, { status: "done", progress: 1 });
            return;
          }
          if (r.status === "FAILED") {
            // Un error interno puntual (no un archivo dañado) se reintenta una vez
            if (r.error === INTERNAL_ERROR && internalRetries < 1) {
              internalRetries++;
              lastError = r.error;
              await sleep(3000);
              continue;
            }
            patch(item.key, { status: "error", error: r.error ?? "No se pudo procesar", processFailed: true });
            return;
          }
          // PROCESSING: otra petición la está optimizando (o quedó colgada y se recuperará sola)
          waitMs = 5000;
        } catch (err) {
          if (!isTransient(err)) {
            patch(item.key, { status: "error", error: (err as Error).message, processFailed: true });
            return;
          }
          lastError = (err as Error).message;
          transientFailures++;
          waitMs = Math.min(2000 * 2 ** (transientFailures - 1), 15_000);
        }
        await sleep(waitMs);
      }
      patch(item.key, {
        status: "error",
        error: `${lastError}. La foto puede seguir optimizándose: recarga en unos minutos o pulsa Reprocesar.`,
        processFailed: true,
      });
    },
    [patch],
  );

  const uploadOne = useCallback(
    async (item: Item) => {
      const controller = new AbortController();
      controllers.current.set(item.key, controller);
      let upload = item.upload!;
      patch(item.key, { status: "uploading", progress: 0, error: undefined });
      try {
        await withRetry(
          async (attempt) => {
            // URL caducada o rechazada en un reintento: se pide otra
            if (attempt > 1 && new Date(upload.expiresAt).getTime() - Date.now() < 60_000) {
              upload = (await postJson<{ upload: PresignedUpload }>(`/api/uploads/${item.imageId}/renew`, {})).upload;
            }
            await putWithProgress(upload, item.file, (f) => patch(item.key, { progress: f }), controller.signal);
          },
          {
            attempts: 3,
            signal: controller.signal,
            isRetryable: (e) => !(e instanceof UploadHttpError) || e.status === 0 || e.status === 403 || e.status >= 500 || e.status === 429,
          },
        );
        patch(item.key, { progress: 1 });
        return true;
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          patch(item.key, { status: "cancelled" });
          if (item.imageId) void deleteImagesAction([item.imageId]);
        } else {
          patch(item.key, { status: "error", error: "La subida falló. Comprueba tu conexión y reinténtalo." });
        }
        return false;
      } finally {
        controllers.current.delete(item.key);
      }
    },
    [patch],
  );

  const start = useCallback(
    async (batch: Item[]) => {
      setRunning(true);
      try {
        // 1) Firmas en lotes de 10
        for (let i = 0; i < batch.length; i += SIGN_CHUNK_SIZE) {
          const chunk = batch.slice(i, i + SIGN_CHUNK_SIZE);
          chunk.forEach((c) => patch(c.key, { status: "signing" }));
          try {
            const { uploads } = await withRetry(
              () =>
                postJson<{ uploads: { id: string; upload: PresignedUpload }[] }>("/api/uploads/sign", {
                  galleryId,
                  files: chunk.map((c) => ({ name: c.file.name, type: c.file.type, size: c.file.size })),
                }),
              { attempts: 3, baseMs: 1500, isRetryable: isTransient },
            );
            chunk.forEach((c, idx) => {
              c.imageId = uploads[idx].id;
              c.upload = uploads[idx].upload;
              patch(c.key, { imageId: c.imageId, upload: c.upload, status: "queued" });
            });
          } catch (err) {
            chunk.forEach((c) => patch(c.key, { status: "error", error: (err as Error).message }));
          }
        }

        // 2) Subidas (3 en paralelo) y 3) procesado (2 en paralelo) en cuanto cada una termina
        const processQueue: Item[] = [];
        let activeProcessors = 0;
        const pump = () => {
          while (activeProcessors < PROCESS_CONCURRENCY && processQueue.length) {
            const next = processQueue.shift()!;
            activeProcessors++;
            void processOne(next).finally(() => {
              activeProcessors--;
              pump();
            });
          }
        };
        const signed = batch.filter((b) => b.imageId && b.upload);
        await runWithConcurrency(signed, UPLOAD_CONCURRENCY, async (item) => {
          if (cancelledKeys.current.has(item.key)) return;
          if (await uploadOne(item)) {
            processQueue.push(item);
            pump();
          }
        });
        // Espera a que terminen los procesados pendientes
        while (activeProcessors > 0 || processQueue.length) await new Promise((r) => setTimeout(r, 300));
      } finally {
        setRunning(false);
        router.refresh();
      }
    },
    [galleryId, patch, processOne, router, uploadOne],
  );

  const addFiles = (list: FileList | File[]) => {
    const files = Array.from(list);
    const bad: string[] = [];
    const good: Item[] = [];
    for (const f of files) {
      if (!(ACCEPTED_MIME_TYPES as readonly string[]).includes(f.type)) bad.push(`${f.name}: formato no admitido`);
      else if (f.size > maxBytes) bad.push(`${f.name}: supera ${formatBytes(maxBytes)}`);
      else good.push({ key: `${f.name}-${f.size}-${f.lastModified}-${Math.random().toString(36).slice(2)}`, file: f, status: "queued", progress: 0 });
    }
    if (good.length > maxFiles) {
      bad.push(`Máximo ${maxFiles} fotos por tanda: se han ignorado ${good.length - maxFiles}.`);
      good.length = maxFiles;
    }
    setRejected(bad);
    if (!good.length) return;
    setItems((prev) => [...prev.filter((p) => p.status !== "done" && p.status !== "cancelled"), ...good]);
    void start(good);
  };

  const retry = (item: Item) => {
    if (item.processFailed && item.imageId) {
      void processOne(item).then(() => router.refresh());
      return;
    }
    if (item.imageId && item.upload) {
      setRunning(true);
      void uploadOne(item)
        .then(async (ok) => {
          if (ok) await processOne(item);
        })
        .finally(() => {
          setRunning(false);
          router.refresh();
        });
    } else {
      void start([item]);
    }
  };

  const cancel = (item: Item) => {
    const controller = controllers.current.get(item.key);
    if (controller) return controller.abort(); // uploadOne marca la cancelación y borra el registro
    cancelledKeys.current.add(item.key);
    patch(item.key, { status: "cancelled" });
    if (item.imageId) void deleteImagesAction([item.imageId]);
  };

  const done = items.filter((i) => i.status === "done").length;
  const failed = items.filter((i) => i.status === "error").length;
  const totalBytes = items.reduce((s, i) => s + i.file.size, 0);
  const sentBytes = items.reduce((s, i) => s + i.file.size * (i.status === "done" || i.status === "processing" ? 1 : i.progress), 0);

  return (
    <div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center border border-dashed px-6 py-10 text-center transition-colors ${
          dragging ? "border-ink bg-white" : "border-line bg-white/50 hover:border-ink"
        }`}
      >
        <input
          type="file"
          multiple
          accept={ACCEPTED_MIME_TYPES.join(",")}
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <span className="font-serif text-2xl">Arrastra tus fotos aquí</span>
        <span className="mt-2 text-sm text-muted">
          o pulsa para elegirlas · JPEG, PNG, WebP, AVIF o TIFF · hasta {formatBytes(maxBytes)} cada una · {maxFiles} por tanda
        </span>
      </label>

      {rejected.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-danger" role="alert">
          {rejected.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}

      {items.length > 0 && (
        <div className="mt-4 border border-line bg-white/60">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 text-sm">
            <span>
              {done} de {items.length} listas{failed > 0 && <span className="text-danger"> · {failed} con error</span>}
            </span>
            <span className="text-muted">{formatBytes(sentBytes)} / {formatBytes(totalBytes)}</span>
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {items.map((item) => (
              <li key={item.key} className="flex items-center gap-3 px-4 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <span className="truncate">{item.file.name}</span>
                    <span className={`shrink-0 text-xs ${item.status === "error" ? "text-danger" : item.status === "done" ? "text-ok" : "text-muted"}`}>
                      {STATUS_LABEL[item.status]}
                      {item.status === "uploading" && ` ${Math.round(item.progress * 100)} %`}
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full bg-paper-deep" aria-hidden>
                    <div
                      className={`h-1 transition-[width] duration-300 ${item.status === "error" ? "bg-danger" : item.status === "done" ? "bg-ok" : "bg-ink"}`}
                      style={{ width: `${Math.round((item.status === "done" || item.status === "processing" ? 1 : item.progress) * 100)}%` }}
                    />
                  </div>
                  {item.error && <p className="mt-1 text-xs text-danger">{item.error}</p>}
                </div>
                {item.status === "error" && (
                  <Button size="sm" variant="secondary" onClick={() => retry(item)}>
                    {item.processFailed ? "Reprocesar" : "Reintentar"}
                  </Button>
                )}
                {(item.status === "uploading" || item.status === "queued") && item.upload && (
                  <Button size="sm" variant="ghost" onClick={() => cancel(item)}>
                    Cancelar
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
