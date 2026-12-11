import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Bucket, PresignedUpload, StorageProvider } from "./types";

/**
 * Almacenamiento en disco SOLO para desarrollo y pruebas. Imita el flujo de R2:
 * URLs de subida firmadas (HMAC) y caducadas, y un espacio público separado.
 * En producción está desactivado (ver env.ts y las rutas /api/dev-storage).
 */
export class LocalStorage implements StorageProvider {
  constructor(
    private root: string,
    private secret: string,
    private baseUrl: string,
  ) {}

  private file(bucket: Bucket, key: string) {
    const safe = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
    if (safe.includes("..") || path.isAbsolute(safe)) throw new Error("Clave inválida");
    return path.join(this.root, bucket, safe);
  }

  sign(payload: string) {
    return createHmac("sha256", this.secret).update(payload).digest("hex");
  }

  verify(payload: string, signature: string) {
    const expected = Buffer.from(this.sign(payload), "hex");
    const given = Buffer.from(signature, "hex");
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  async presignUpload(key: string, contentType: string, contentLength: number, expiresInSeconds: number): Promise<PresignedUpload> {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = `${key}|${contentType}|${contentLength}|${exp}`;
    const qs = new URLSearchParams({ key, type: contentType, len: String(contentLength), exp: String(exp), sig: this.sign(payload) });
    return {
      url: `${this.baseUrl}/api/dev-storage/upload?${qs}`,
      method: "PUT",
      headers: { "Content-Type": contentType },
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  async head(bucket: Bucket, key: string) {
    try {
      const s = await stat(this.file(bucket, key));
      return { size: s.size };
    } catch {
      return null;
    }
  }

  async getObject(bucket: Bucket, key: string) {
    return readFile(this.file(bucket, key));
  }

  async putObject(bucket: Bucket, key: string, body: Buffer) {
    const f = this.file(bucket, key);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, body);
  }

  async deletePrefix(bucket: Bucket, prefix: string) {
    await rm(this.file(bucket, prefix), { recursive: true, force: true });
    return 1;
  }

  async deleteKeys(bucket: Bucket, keys: string[]) {
    await Promise.all(keys.map((k) => rm(this.file(bucket, k), { force: true })));
  }
}
