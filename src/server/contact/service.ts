import "server-only";
import { db } from "@/server/db";
import type { ContactMessageInput } from "@/lib/validation/contact";

/** Guarda un mensaje del formulario. La base de datos es la fuente de verdad. */
export async function saveContactMessage(input: ContactMessageInput, meta: { ipHash: string; userAgent: string | null }) {
  return db.contactMessage.create({
    data: {
      name: input.name,
      email: input.email,
      subject: input.subject,
      message: input.message,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
    },
    select: { id: true },
  });
}

/**
 * Aviso opcional por email (Resend). Si no está configurado o falla, el mensaje
 * ya está guardado y se ve en el panel: nunca se pierde.
 */
export async function notifyByEmail(input: ContactMessageInput) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_NOTIFY_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!key || !to || !from) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: input.email,
        subject: `Nuevo mensaje en Fot.drew${input.subject ? `: ${input.subject}` : ""}`,
        // Solo texto plano: sin HTML no hay inyección posible en el correo.
        text: `De: ${input.name} <${input.email}>\n\n${input.message}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("[contacto] Resend respondió", res.status);
  } catch (err) {
    console.error("[contacto] No se pudo enviar el aviso por email", err instanceof Error ? err.message : err);
  }
}
