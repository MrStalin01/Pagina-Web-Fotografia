import type { z } from "zod";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function fail(error: string, fieldErrors?: Record<string, string>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

export function fromZodError(err: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: "Revisa los campos marcados.", fieldErrors };
}

/** Error esperado con mensaje apto para mostrar en el panel. */
export class UserError extends Error {}

/** Ejecuta una acción y convierte errores inesperados en un mensaje genérico (sin detalles internos). */
export async function safely<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    // redirect()/notFound() de Next.js deben propagarse
    if (err && typeof err === "object" && "digest" in err) throw err;
    console.error("[panel] Error inesperado", err);
    return { ok: false, error: "Ha ocurrido un error inesperado. Inténtalo de nuevo." };
  }
}
