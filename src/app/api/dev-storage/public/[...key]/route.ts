import { connection, NextResponse, type NextRequest } from "next/server";
import { isLocalStorageEnabled, localStorage } from "@/server/storage";

const TYPES: Record<string, string> = { avif: "image/avif", webp: "image/webp", jpg: "image/jpeg", png: "image/png" };

/** Sirve los derivados en desarrollo (en producción los sirve el CDN de R2). */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/dev-storage/public/[...key]">) {
  await connection();
  if (!isLocalStorageEnabled()) return new NextResponse(null, { status: 404 });
  const { key } = await ctx.params;
  const joined = key.join("/");
  if (!joined.startsWith("derived/") || joined.includes("..")) return new NextResponse(null, { status: 404 });
  try {
    const body = await localStorage().getObject("public", joined);
    const ext = joined.split(".").pop() ?? "";
    return new NextResponse(new Uint8Array(body), {
      headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
