"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { slugify } from "@/lib/slug";
import type { ActionResult } from "@/server/action-result";
import { ResultMessage } from "./result-message";

type Values = { name: string; slug: string; description: string | null; published: boolean; seoTitle: string | null; seoDescription: string | null };

export function CategoryForm({
  action,
  initial,
  submitLabel,
}: {
  action: (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  initial?: Values;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const fe = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <form action={formAction} className="max-w-2xl space-y-5">
      <Field label="Nombre" error={fe.name}>
        <Input
          name="name"
          required
          maxLength={60}
          value={name}
          invalid={!!fe.name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
        />
      </Field>
      <Field label="Dirección (URL)" hint={`fotdrew.es/portafolio/${slug || "…"}`} error={fe.slug}>
        <Input
          name="slug"
          required
          maxLength={80}
          value={slug}
          invalid={!!fe.slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value.toLowerCase());
          }}
        />
      </Field>
      <Field label="Descripción (opcional)" error={fe.description}>
        <Textarea name="description" rows={3} maxLength={600} defaultValue={initial?.description ?? ""} />
      </Field>
      <Checkbox name="published" label="Publicada (visible en la web si tiene fotos)" defaultChecked={initial?.published ?? true} />
      <details className="border border-line bg-white/40 p-4">
        <summary className="cursor-pointer text-sm font-medium">SEO (opcional)</summary>
        <div className="mt-4 space-y-4">
          <Field label="Título SEO" hint="Hasta 70 caracteres. Si se deja vacío se usa el nombre." error={fe.seoTitle}>
            <Input name="seoTitle" maxLength={70} defaultValue={initial?.seoTitle ?? ""} />
          </Field>
          <Field label="Descripción SEO" hint="Hasta 160 caracteres." error={fe.seoDescription}>
            <Textarea name="seoDescription" rows={2} maxLength={160} defaultValue={initial?.seoDescription ?? ""} />
          </Field>
        </div>
      </details>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : submitLabel}</Button>
        <ResultMessage result={state} />
      </div>
    </form>
  );
}
