import type { NextRequest } from "next/server";
import { z } from "zod";
import { renewUpload } from "@/server/images/service";
import { adminApi, ApiError } from "@/server/security/api";

/** Nueva URL firmada para reintentar una subida (p. ej. si caducó la anterior). */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/uploads/[id]/renew">) {
  return adminApi(req, async () => {
    const { id } = await ctx.params;
    if (!z.string().regex(/^[a-z0-9]{1,40}$/i).safeParse(id).success) throw new ApiError(400, "Identificador inválido");
    return { upload: await renewUpload(id) };
  });
}
