import type { NextRequest } from "next/server";
import { signRequestSchema } from "@/lib/validation/upload";
import { createUploads } from "@/server/images/service";
import { uploadLimits } from "@/server/images/limits";
import { rateLimit } from "@/server/security/rate-limit";
import { adminApi, ApiError, readJson } from "@/server/security/api";

/** Firma URLs de subida directa (lotes de hasta 10 archivos). */
export async function POST(req: NextRequest) {
  return adminApi(req, async (adminId) => {
    const { maxBytes, maxFilesPerBatch } = uploadLimits();
    const parsed = signRequestSchema(maxBytes).safeParse(await readJson(req));
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? "Datos inválidos");

    // Límite de firmas: protege frente a abusos aunque alguien robara la sesión
    const limit = await rateLimit(`sign:${adminId}`, maxFilesPerBatch * 10, 3600);
    if (!limit.ok) throw new ApiError(429, "Has alcanzado el límite de subidas por hora. Espera un poco.");

    const uploads = await createUploads(parsed.data.galleryId, parsed.data.files);
    return { uploads };
  });
}
