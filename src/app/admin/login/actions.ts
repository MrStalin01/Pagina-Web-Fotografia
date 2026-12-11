"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/server/auth/auth";
import { rateLimit } from "@/server/security/rate-limit";
import { clientIp, hashIp } from "@/server/security/request";

export type LoginState = { error?: string; email?: string };

const loginInput = z.object({
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  password: z.string().min(1).max(128),
});

const GENERIC_ERROR = "Email o contraseña incorrectos.";

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const parsed = loginInput.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: GENERIC_ERROR, email };

  const ipHash = hashIp(await clientIp());
  // 5 intentos por IP cada 15 minutos, y 10 por cuenta cada hora (frena ataques distribuidos)
  const [byIp, byAccount] = await Promise.all([
    rateLimit(`login:ip:${ipHash}`, 5, 15 * 60),
    rateLimit(`login:acct:${parsed.data.email}`, 10, 60 * 60),
  ]);
  if (!byIp.ok || !byAccount.ok) {
    const minutes = Math.ceil(Math.max(byIp.retryAfterSeconds, byAccount.retryAfterSeconds) / 60);
    return { error: `Demasiados intentos. Vuelve a intentarlo en ${minutes} min.`, email };
  }

  try {
    await auth.api.signInEmail({
      body: { email: parsed.data.email, password: parsed.data.password, rememberMe: true },
      headers: await headers(),
    });
  } catch {
    // Mismo mensaje para email inexistente o contraseña incorrecta
    return { error: GENERIC_ERROR, email };
  }
  redirect("/admin");
}

export async function logout() {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    // Sin sesión: nada que cerrar
  }
  redirect("/admin/login");
}
