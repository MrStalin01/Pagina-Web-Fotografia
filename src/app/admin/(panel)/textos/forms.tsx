"use client";

import { useActionState, useState, useTransition } from "react";
import { ResultMessage } from "@/components/admin/result-message";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import type { ActionResult } from "@/server/action-result";
import { updateAboutFactsAction, updateSiteTextsAction } from "@/server/settings/actions";
import type { AboutFact } from "@/server/settings/types";

type Texts = {
  siteName: string; tagline: string; heroTitle: string; heroSubtitle: string; introTitle: string; introText: string;
  aboutTitle: string; aboutText: string; seoTitle: string; seoDescription: string;
};

export function TextsForm({ initial }: { initial: Texts }) {
  const [state, action, pending] = useActionState(updateSiteTextsAction, null);
  const fe = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  return (
    <form action={action} className="space-y-8">
      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-ink-soft">General</legend>
        <Field label="Nombre de la web" error={fe.siteName}><Input name="siteName" required maxLength={60} defaultValue={initial.siteName} /></Field>
        <Field label="Lema" error={fe.tagline}><Input name="tagline" maxLength={120} defaultValue={initial.tagline} /></Field>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-ink-soft">Portada del inicio</legend>
        <Field label="Título de portada" hint="Vacío: se usa el nombre de la web." error={fe.heroTitle}><Input name="heroTitle" maxLength={120} defaultValue={initial.heroTitle} /></Field>
        <Field label="Subtítulo de portada" hint="Vacío: se usa el lema." error={fe.heroSubtitle}><Input name="heroSubtitle" maxLength={240} defaultValue={initial.heroSubtitle} /></Field>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-ink-soft">Presentación breve (inicio)</legend>
        <Field label="Título" error={fe.introTitle}><Input name="introTitle" maxLength={120} defaultValue={initial.introTitle} /></Field>
        <Field label="Texto" hint="Separa párrafos con una línea en blanco." error={fe.introText}><Textarea name="introText" rows={5} maxLength={2000} defaultValue={initial.introText} /></Field>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-ink-soft">Sobre mí</legend>
        <Field label="Título" error={fe.aboutTitle}><Input name="aboutTitle" maxLength={120} defaultValue={initial.aboutTitle} /></Field>
        <Field label="Texto" hint="Presentación personal y descripción de tu trabajo. Separa párrafos con una línea en blanco." error={fe.aboutText}>
          <Textarea name="aboutText" rows={12} maxLength={6000} defaultValue={initial.aboutText} />
        </Field>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-ink-soft">SEO del inicio</legend>
        <Field label="Título SEO" hint="Hasta 70 caracteres." error={fe.seoTitle}><Input name="seoTitle" maxLength={70} defaultValue={initial.seoTitle} /></Field>
        <Field label="Descripción SEO" hint="Hasta 160 caracteres. Aparece en Google bajo el título." error={fe.seoDescription}><Textarea name="seoDescription" rows={2} maxLength={160} defaultValue={initial.seoDescription} /></Field>
      </fieldset>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar textos"}</Button>
        <ResultMessage result={state} />
      </div>
    </form>
  );
}

export function AboutFactsEditor({ initial }: { initial: AboutFact[] }) {
  const [facts, setFacts] = useState(initial);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">Pares de dato y valor, p. ej. «Ubicación» y tu ciudad, o «Equipo» y tu cámara.</p>
      {facts.map((f, i) => (
        <div key={i} className="flex gap-2">
          <Input aria-label="Dato" placeholder="Dato" maxLength={40} value={f.label} className="!mt-0" onChange={(e) => setFacts(facts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
          <Input aria-label="Valor" placeholder="Valor" maxLength={120} value={f.value} className="!mt-0" onChange={(e) => setFacts(facts.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
          <Button variant="ghost" size="sm" onClick={() => setFacts(facts.filter((_, j) => j !== i))} aria-label="Quitar">✕</Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        {facts.length < 12 && <Button variant="secondary" size="sm" onClick={() => setFacts([...facts, { label: "", value: "" }])}>Añadir dato</Button>}
        <Button size="sm" disabled={pending} onClick={() => start(async () => setResult(await updateAboutFactsAction(facts)))}>Guardar</Button>
        <ResultMessage result={result} />
      </div>
    </div>
  );
}
