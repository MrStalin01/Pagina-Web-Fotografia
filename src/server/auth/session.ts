import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

/** Sesión actual (memorizada durante la petición). */
export const getSession = cache(async () => {
  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch {
    return null;
  }
});

/**
 * Exige un administrador autenticado. Se llama en CADA página, acción y ruta del panel:
 * el proxy solo redirige, no es la única barrera.
 */
export async function requireAdmin() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return session;
}

/** Variante para Server Actions y rutas API: no redirige, responde como si no existiera. */
export async function assertAdmin() {
  const session = await getSession();
  if (!session) notFound();
  return session;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("No autorizado");
  }
}

/** Variante para Route Handlers: lanza un error que el handler convierte en 401. */
export async function adminOrThrow() {
  const session = await getSession();
  if (!session) throw new UnauthorizedError();
  return session;
}
