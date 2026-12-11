"use client";

import { useActionState } from "react";
import type { ContactState } from "@/app/(public)/contacto/actions";

type Action = (prev: ContactState, formData: FormData) => Promise<ContactState>;

const field =
  "w-full border-0 border-b border-line bg-transparent px-0 py-3 text-lg outline-none transition-colors placeholder:text-muted/60 focus:border-ink focus-visible:outline-none aria-[invalid=true]:border-danger";

export function ContactForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" });

  if (state.status === "ok") {
    return (
      <div role="status" className="border-t border-ink pt-8">
        <p className="font-serif text-3xl">Mensaje enviado.</p>
        <p className="mt-3 text-ink-soft">Gracias por escribir. Te responderé lo antes posible.</p>
      </div>
    );
  }

  const v = state.values;
  const err = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="space-y-8">
      <div className="grid gap-8 md:grid-cols-2">
        <label className="block">
          <span className="eyebrow">Nombre</span>
          <input name="name" autoComplete="name" required maxLength={100} defaultValue={v?.name} aria-invalid={!!err.name} aria-describedby={err.name ? "e-name" : undefined} className={field} />
          {err.name && <span id="e-name" className="mt-1 block text-sm text-danger">{err.name}</span>}
        </label>
        <label className="block">
          <span className="eyebrow">Email</span>
          <input name="email" type="email" autoComplete="email" required maxLength={200} defaultValue={v?.email} aria-invalid={!!err.email} aria-describedby={err.email ? "e-email" : undefined} className={field} />
          {err.email && <span id="e-email" className="mt-1 block text-sm text-danger">{err.email}</span>}
        </label>
      </div>
      <label className="block">
        <span className="eyebrow">Asunto (opcional)</span>
        <input name="subject" maxLength={150} defaultValue={v?.subject} className={field} />
      </label>
      <label className="block">
        <span className="eyebrow">Mensaje</span>
        <textarea name="message" required rows={6} maxLength={5000} defaultValue={v?.message} aria-invalid={!!err.message} aria-describedby={err.message ? "e-message" : undefined} className={`${field} resize-y`} />
        {err.message && <span id="e-message" className="mt-1 block text-sm text-danger">{err.message}</span>}
      </label>
      {/* Campo trampa anti-bots: oculto para personas y lectores de pantalla */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Web
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state.status === "error" && state.message && (
        <p role="alert" className="text-sm text-danger">{state.message}</p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="group inline-flex items-center gap-3 border border-ink px-8 py-4 text-xs uppercase tracking-[0.2em] transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
      >
        {pending ? "Enviando…" : "Enviar mensaje"}
        <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
      </button>
    </form>
  );
}
