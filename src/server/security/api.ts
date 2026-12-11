import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { UserError } from "@/server/action-result";
import { adminOrThrow, UnauthorizedError } from "@/server/auth/session";

/** Rechaza peticiones que no vienen de nuestra propia web (defensa CSRF extra a SameSite). */
export function isSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const allowed = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? req.nextUrl.origin).origin;
  return origin === allowed || origin === req.nextUrl.origin;
}

/**
 * Envoltorio para rutas API del panel: origen, sesión, JSON y errores sin detalles internos.
 */
export async function adminApi<T>(req: NextRequest, fn: (adminId: string) => Promise<T>) {
  try {
    if (!isSameOrigin(req)) return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
    const session = await adminOrThrow();
    const data = await fn(session.user.id);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    if (err instanceof UserError) return NextResponse.json({ error: err.message }, { status: 400 });
    if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[api]", req.nextUrl.pathname, err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function readJson(req: NextRequest, maxBytes = 64 * 1024): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new ApiError(413, "Petición demasiado grande");
  const text = await req.text();
  if (text.length > maxBytes) throw new ApiError(413, "Petición demasiado grande");
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "JSON inválido");
  }
}
