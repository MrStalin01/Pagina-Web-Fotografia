/**
 * Utilidades de subida en el navegador: PUT directo al almacenamiento con progreso,
 * reintentos con espera creciente y ejecución con concurrencia limitada.
 */

export class UploadHttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

export type PresignedUpload = { url: string; method: "PUT"; headers: Record<string, string>; expiresAt: string };

export function putWithProgress(
  upload: PresignedUpload,
  file: Blob,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(upload.method, upload.url);
    for (const [k, v] of Object.entries(upload.headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new UploadHttpError(xhr.status)));
    xhr.onerror = () => reject(new UploadHttpError(0));
    xhr.ontimeout = () => reject(new UploadHttpError(0));
    xhr.onabort = () => reject(new DOMException("Cancelada", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Cancelada", "AbortError"));
    }, { once: true });
  });

/** Reintenta `fn` hasta `attempts` veces con espera 1 s, 3 s, 9 s… salvo errores no recuperables. */
export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  { attempts = 3, baseMs = 1000, isRetryable = () => true, signal }: { attempts?: number; baseMs?: number; isRetryable?: (e: unknown) => boolean; signal?: AbortSignal } = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if ((err as Error)?.name === "AbortError" || attempt === attempts || !isRetryable(err)) throw err;
      await sleep(baseMs * 3 ** (attempt - 1), signal);
    }
  }
  throw lastError;
}

/** Ejecuta tareas con un máximo de `limit` en paralelo. */
export async function runWithConcurrency<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) {
      const next = queue.shift()!;
      await worker(next);
    }
  });
  await Promise.all(runners);
}

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / 1024 / 1024;
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
}
