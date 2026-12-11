"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/server/action-result";
import { Thumb } from "./thumb";
import { ResultMessage } from "./result-message";

type Candidate = { id: string; version: number; widths: number[]; alt: string; blurDataUrl: string | null };

export function CoverPicker({
  current,
  candidates,
  onPick,
  emptyText,
}: {
  current: string | null;
  candidates: Candidate[];
  onPick: (imageId: string | null) => Promise<ActionResult>;
  emptyText: string;
}) {
  const [selected, setSelected] = useState(current);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  if (!candidates.length) return <p className="text-sm text-muted">{emptyText}</p>;
  const pick = (id: string | null) =>
    start(async () => {
      const r = await onPick(id);
      setResult(r);
      if (r.ok) setSelected(id);
    });
  return (
    <div>
      <div className="grid grid-cols-4 gap-1.5">
        {candidates.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={pending}
            onClick={() => pick(c.id)}
            aria-pressed={selected === c.id}
            className="relative aspect-square overflow-hidden outline-offset-2 aria-pressed:outline aria-pressed:outline-2 aria-pressed:outline-ink"
          >
            <Thumb image={c} className="h-full w-full" />
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-4">
        {selected && (
          <button type="button" className="text-xs underline" onClick={() => pick(null)} disabled={pending}>
            Usar portada automática
          </button>
        )}
        <ResultMessage result={result} />
      </div>
    </div>
  );
}
