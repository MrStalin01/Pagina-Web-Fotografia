import { NextResponse, type NextRequest } from "next/server";
import { isLocalStorageEnabled, localStorage } from "@/server/storage";

/**
 * Destino de las subidas firmadas en desarrollo (imita un PUT a R2).
 * Comprueba firma, caducidad, tipo y tamaño exactos. Desactivado en producción.
 */
export async function PUT(req: NextRequest) {
  if (!isLocalStorageEnabled()) return new NextResponse(null, { status: 404 });
  const p = req.nextUrl.searchParams;
  const key = p.get("key") ?? "";
  const type = p.get("type") ?? "";
  const len = Number(p.get("len"));
  const exp = Number(p.get("exp"));
  const sig = p.get("sig") ?? "";
  const store = localStorage();

  if (!/^[0-9a-f]{64}$/.test(sig) || !store.verify(`${key}|${type}|${len}|${exp}`, sig)) {
    return new NextResponse("SignatureDoesNotMatch", { status: 403 });
  }
  if (Date.now() / 1000 > exp) return new NextResponse("Request has expired", { status: 403 });
  if (req.headers.get("content-type") !== type) return new NextResponse("Content-Type mismatch", { status: 403 });
  if (!key.startsWith("originals/")) return new NextResponse("Bad key", { status: 400 });

  const body = Buffer.from(await req.arrayBuffer());
  if (body.length !== len) return new NextResponse("Content-Length mismatch", { status: 400 });
  await store.putObject("originals", key, body);
  return new NextResponse(null, { status: 200 });
}
