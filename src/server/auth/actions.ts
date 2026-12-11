"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "./auth";
import { assertAdmin } from "./session";
import { fail, fromZodError, safely, type ActionResult } from "@/server/action-result";

const changePasswordInput = z
  .object({
    currentPassword: z.string().min(1, "Obligatoria").max(128),
    newPassword: z.string().min(12, "Mínimo 12 caracteres").max(128),
    confirm: z.string(),
  })
  .refine((d) => d.newPassword === d.confirm, { path: ["confirm"], message: "No coincide" });

export async function changePassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    const parsed = changePasswordInput.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    try {
      await auth.api.changePassword({
        body: { currentPassword: parsed.data.currentPassword, newPassword: parsed.data.newPassword, revokeOtherSessions: true },
        headers: await headers(),
      });
    } catch {
      return fail("La contraseña actual no es correcta.", { currentPassword: "Incorrecta" });
    }
    return { ok: true, message: "Contraseña cambiada. Se han cerrado las demás sesiones." };
  });
}

export async function revokeOtherSessions(): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    await auth.api.revokeOtherSessions({ headers: await headers() });
    return { ok: true, message: "Se han cerrado todas las demás sesiones." };
  });
}
