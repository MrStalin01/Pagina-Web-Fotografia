import { NextResponse, type NextRequest } from "next/server";

/**
 * Comprobación optimista: si no hay cookie de sesión, redirige al login.
 * La verificación real de la sesión se hace en el servidor en cada página y acción
 * del panel (requireAdmin). Esto solo evita renderizar el panel a visitantes.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();

  const hasSession =
    request.cookies.has("__Secure-fotdrew.session_token") || request.cookies.has("fotdrew.session_token");
  if (!hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
