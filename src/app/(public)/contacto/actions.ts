"use server";

import { headers } from "next/headers";
import { contactMessageInput } from "@/lib/validation/contact";
import { notifyByEmail, saveContactMessage } from "@/server/contact/service";
import { rateLimit } from "@/server/security/rate-limit";
import { clientIp, hashIp } from "@/server/security/request";

export type ContactState = {
  status: "idle" | "ok" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "subject" | "message", string>>;
  values?: { name: string; email: string; subject: string; message: string };
};

export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    subject: String(formData.get("subject") ?? ""),
    message: String(formData.get("message") ?? ""),
    website: String(formData.get("website") ?? ""),
  };
  const values = { name: raw.name, email: raw.email, subject: raw.subject, message: raw.message };

  const parsed = contactMessageInput.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: ContactState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const k = issue.path[0] as keyof NonNullable<ContactState["fieldErrors"]>;
      if (k && !fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return { status: "error", message: "Revisa los campos marcados.", fieldErrors, values };
  }

  // Campo trampa relleno: respondemos como si todo fuera bien, sin guardar nada.
  if (parsed.data.website) return { status: "ok" };

  try {
    const ipHash = hashIp(await clientIp());
    const limit = await rateLimit(`contact:${ipHash}`, 5, 3600);
    if (!limit.ok) {
      return { status: "error", message: "Has enviado varios mensajes seguidos. Inténtalo de nuevo más tarde.", values };
    }
    const userAgent = (await headers()).get("user-agent");
    await saveContactMessage(parsed.data, { ipHash, userAgent });
    await notifyByEmail(parsed.data);
    return { status: "ok" };
  } catch (err) {
    console.error("[contacto] Error guardando el mensaje", err instanceof Error ? err.message : err);
    return { status: "error", message: "No se pudo enviar el mensaje. Inténtalo de nuevo en unos minutos.", values };
  }
}
