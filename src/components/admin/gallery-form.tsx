"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { slugify } from "@/lib/slug";
import type { ActionResult } from "@/server/action-result";
import { ResultMessage } from "./result-message";

type Values = {
  categoryId: string;
  title: string;
  slug: string;
  description: string | null;
  published: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
};

export function GalleryForm({
  action,
  categories,
  initial,
  submitLabel,
}: {
  action: (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  categories: { id: string; name: string; slug: string }[];
  initial?: Partial<Values>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categories[0]?.id ?? "");
  const [slugTouched, setSlugTouched] = useState(!!initial?.slug);
  const fe = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const catSlug = categories.find((c) => c.id === categoryId)?.slug ?? "…";

  if (!categories.length) return <p className="text-sm text-muted">Crea primero una categoría.</p>;

  return (
    <form action={formAction} className="max-w-2xl space-y-5">
      <Field label="Categoría" error={fe.categoryId}>
        <Select name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
      </Field>
      <Field label="Título" error={fe.title}>
        <Input
          name="title"
          required
          maxLength={100}
          value={title}
          invalid={!!fe.title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
        />
      </Field>
      <Field label="Dirección (URL)" hint={`fotdrew.es/portafolio/${catSlug}/${slug || "…"}`} error={fe.slug}>
        <Input name="slug" required maxLength={80} value={slug} invalid={!!fe.slug} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
      </Field>
      <Field label="Descripción (opcional)" error={fe.description}>
        <Textarea name="description" rows={4} maxLength={2000} defaultValue={initial?.description ?? ""} />
      </Field>
      <Checkbox name="published" label="Publicada (visible en la web)" defaultChecked={initial?.published ?? true} />
      <details className="border border-line bg-white/40 p-4">
        <summary className="cursor-pointer text-sm font-medium">SEO (opcional)</summary>
        <div className="mt-4 space-y-4">
          <Field label="Título SEO" hint="Hasta 70 caracteres." error={fe.seoTitle}>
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
