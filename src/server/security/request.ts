import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";

/** IP del cliente. En Vercel, x-forwarded-for lo fija la plataforma (primer valor). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip") ?? "unknown";
}

/** Hash con sal de la IP: sirve para limitar abusos sin guardar la IP en claro. */
export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT ?? "";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}
