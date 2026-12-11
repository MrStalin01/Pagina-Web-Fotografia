import type { NextRequest } from "next/server";
import { replaceRequestSchema } from "@/lib/validation/upload";
import { uploadLimits } from "@/server/images/limits";
import { prepareReplacement } from "@/server/images/service";
import { adminApi, ApiError, readJson } from "@/server/security/api";

/** Firma la subida de una nueva versión de una foto existente (sustituir). */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/uploads/[id]/replace">) {
  return adminApi(req, async () => {
    const { id } = await ctx.params;
    const body = (await readJson(req)) as Record<string, unknown>;
    const parsed = replaceRequestSchema(uploadLimits().maxBytes).safeParse({ ...body, imageId: id });
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? "Datos inválidos");
    return { upload: await prepareReplacement(parsed.data.imageId, parsed.data.file) };
  });
}
