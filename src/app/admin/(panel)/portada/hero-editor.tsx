"use client";

import { useState, useTransition } from "react";
import { SortableList } from "@/components/admin/sortable-list";
import { Panel } from "@/components/admin/page-header";
import { ResultMessage } from "@/components/admin/result-message";
import { Thumb } from "@/components/admin/thumb";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/server/action-result";
import { setHeroSlidesAction } from "@/server/images/actions";

type Img = { id: string; version: number; widths: number[]; alt: string; blurDataUrl: string | null; status: string; width?: number | null; height?: number | null };

export function HeroEditor({ current, candidates }: { current: Img[]; candidates: Img[] }) {
  const [slides, setSlides] = useState(current);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const chosen = new Set(slides.map((s) => s.id));

  const save = (next: Img[]) =>
    new Promise<ActionResult>((resolve) =>
      start(async () => {
        const r = await setHeroSlidesAction(next.map((s) => s.id));
        setResult(r);
        resolve(r);
      }),
    );

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
      <Panel title={`En la portada (${slides.length}/6)`}>
        {slides.length === 0 ? (
          <p className="text-sm text-muted">Ninguna foto elegida.</p>
        ) : (
          <SortableList
            items={slides}
            layout="grid"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
            onSave={async (ids) => {
              const next = ids.map((id) => slides.find((s) => s.id === id)!);
              setSlides(next);
              return save(next);
            }}
            render={(img, handle) => (
              <div className="border border-line bg-white">
                <Thumb image={img} className="aspect-video w-full" />
                <div className="flex items-center justify-between">
                  {handle}
                  <button
                    type="button"
                    className="px-2 text-xs underline"
                    disabled={pending}
                    onClick={() => {
                      const next = slides.filter((s) => s.id !== img.id);
                      setSlides(next);
                      void save(next);
                    }}
                  >
                    Quitar
                  </button>
                </div>
              </div>
            )}
          />
        )}
        <div className="mt-2"><ResultMessage result={result} /></div>
      </Panel>
      <Panel title="Fotos disponibles">
        {candidates.length === 0 ? (
          <p className="text-sm text-muted">Sube fotos a una galería para poder elegirlas aquí.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
            {candidates.map((c) => (
              <li key={c.id} className="relative">
                <Thumb image={c} className="aspect-square w-full" />
                {chosen.has(c.id) ? (
                  <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-0.5 text-center text-[10px] uppercase text-paper">En portada</span>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={slides.length >= 6 || pending}
                    className="absolute inset-x-1 bottom-1 !py-0.5 !text-[11px]"
                    onClick={() => {
                      const next = [...slides, c];
                      setSlides(next);
                      void save(next);
                    }}
                  >
                    Añadir
                  </Button>
                )}
                {c.width && c.height && c.height > c.width && <span className="absolute right-1 top-1 bg-white/85 px-1 text-[10px]">vertical</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
