import type { NextRequest } from "next/server";
import { z } from "zod";
import { BusyError, processReplacement, processUploadedImage, ProcessingError, withProcessingSlot } from "@/server/images/processing";
import { refreshPublicSiteFromRoute } from "@/server/revalidate-route";
import { adminApi, ApiError, readJson } from "@/server/security/api";

// El procesado de una foto grande puede tardar: hasta 5 minutos (máximo del plan Hobby de Vercel).
export const maxDuration = 300;

const idSchema = z.string().regex(/^[a-z0-9]{1,40}$/i);
const bodySchema = z.object({ replace: z.boolean().optional() }).default({});

/** Confirma una subida y genera los derivados de esa foto (una foto por invocación). */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/uploads/[id]/process">) {
  return adminApi(req, async () => {
    const { id } = await ctx.params;
    if (!idSchema.safeParse(id).success) throw new ApiError(400, "Identificador inválido");
    const body = bodySchema.parse(await readJson(req).catch(() => ({})));
    try {
      // Una foto a la vez por instancia (evita quedarse sin memoria con subidas múltiples)
      const outcome = await withProcessingSlot(() => (body.replace ? processReplacement(id) : processUploadedImage(id)));
      if (outcome.status === "READY") refreshPublicSiteFromRoute();
      return outcome;
    } catch (err) {
      if (err instanceof ProcessingError) throw new ApiError(400, err.message);
      if (err instanceof BusyError) throw new ApiError(503, err.message);
      throw err;
    }
  });
}
