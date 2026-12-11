"use client";

import { useState, useTransition } from "react";
import { ResultMessage } from "@/components/admin/result-message";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import type { ActionResult } from "@/server/action-result";
import { updateContactSettingsAction } from "@/server/settings/actions";
import type { SocialLink } from "@/server/settings/types";

type Values = { contactIntro: string; contactEmail: string; contactPhone: string; location: string; socialLinks: SocialLink[] };

export function ContactSettingsForm({ initial }: { initial: Values }) {
  const [v, setV] = useState(initial);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const fe = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV({ ...v, [k]: val });

  return (
    <form
      className="max-w-2xl space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setResult(await updateContactSettingsAction(v)));
      }}
    >
      <Field label="Texto de introducción" error={fe.contactIntro}>
        <Textarea rows={3} maxLength={1000} value={v.contactIntro} onChange={(e) => set("contactIntro", e.target.value)} />
      </Field>
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Email público" error={fe.contactEmail}>
          <Input type="email" maxLength={200} value={v.contactEmail} invalid={!!fe.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
        </Field>
        <Field label="Teléfono" error={fe.contactPhone}>
          <Input type="tel" maxLength={40} value={v.contactPhone} invalid={!!fe.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} />
        </Field>
      </div>
      <Field label="Ubicación" error={fe.location}>
        <Input maxLength={120} value={v.location} onChange={(e) => set("location", e.target.value)} />
      </Field>
      <div>
        <p className="text-[13px] font-medium text-ink-soft">Redes sociales y enlaces</p>
        <div className="mt-2 space-y-2">
          {v.socialLinks.map((l, i) => (
            <div key={i} className="flex gap-2">
              <Input aria-label="Nombre" placeholder="Instagram" maxLength={40} className="!mt-0 max-w-40" value={l.label}
                onChange={(e) => set("socialLinks", v.socialLinks.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
              <Input aria-label="URL" placeholder="https://…" maxLength={300} className="!mt-0" value={l.url} invalid={!!fe[`socialLinks.${i}.url`]}
                onChange={(e) => set("socialLinks", v.socialLinks.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
              <Button variant="ghost" size="sm" aria-label="Quitar" onClick={() => set("socialLinks", v.socialLinks.filter((_, j) => j !== i))}>✕</Button>
            </div>
          ))}
          {v.socialLinks.length < 10 && (
            <Button variant="secondary" size="sm" onClick={() => set("socialLinks", [...v.socialLinks, { label: "", url: "" }])}>Añadir enlace</Button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</Button>
        <ResultMessage result={result} />
      </div>
    </form>
  );
}
