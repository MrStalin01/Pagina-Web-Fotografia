import { z } from "zod";
import { id } from "./common";

/** Formatos aceptados para originales. Sharp los decodifica todos. */
export const ACCEPTED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/tiff"] as const;
export type AcceptedMime = (typeof ACCEPTED_MIME_TYPES)[number];

export const MIME_EXTENSION: Record<AcceptedMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/tiff": "tif",
};

export const DEFAULT_MAX_FILE_MB = 60;
export const DEFAULT_MAX_FILES_PER_BATCH = 100;
/** Lote máximo por petición de firma (el panel trocea selecciones mayores). */
export const SIGN_CHUNK_SIZE = 10;

export function uploadFileSchema(maxBytes: number) {
  return z.object({
    name: z.string().trim().min(1).max(255),
    type: z.enum(ACCEPTED_MIME_TYPES, { message: "Formato no admitido (usa JPEG, PNG, WebP, AVIF o TIFF)" }),
    size: z.number().int().positive().max(maxBytes, `Cada foto debe pesar como máximo ${Math.round(maxBytes / 1024 / 1024)} MB`),
  });
}

export function signRequestSchema(maxBytes: number) {
  return z.object({
    galleryId: id,
    files: z.array(uploadFileSchema(maxBytes)).min(1).max(SIGN_CHUNK_SIZE),
  });
}

export const replaceRequestSchema = (maxBytes: number) =>
  z.object({
    imageId: id,
    file: uploadFileSchema(maxBytes),
  });
