/** Dos espacios: originales (privado) y derivados (público, servido por CDN). */
export type Bucket = "originals" | "public";

export type PresignedUpload = {
  url: string;
  method: "PUT";
  /** Cabeceras que el navegador debe enviar tal cual (forman parte de la firma). */
  headers: Record<string, string>;
  expiresAt: string;
};

export interface StorageProvider {
  /** URL temporal y firmada para que el navegador suba un original directamente. */
  presignUpload(key: string, contentType: string, contentLength: number, expiresInSeconds: number): Promise<PresignedUpload>;
  head(bucket: Bucket, key: string): Promise<{ size: number; contentType?: string } | null>;
  getObject(bucket: Bucket, key: string): Promise<Buffer>;
  putObject(bucket: Bucket, key: string, body: Buffer, contentType: string, cacheControl?: string): Promise<void>;
  deletePrefix(bucket: Bucket, prefix: string): Promise<number>;
  deleteKeys(bucket: Bucket, keys: string[]): Promise<void>;
}

export const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";
