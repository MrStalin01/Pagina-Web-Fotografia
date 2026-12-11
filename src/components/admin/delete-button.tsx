"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/server/action-result";

/** Borrado con confirmación en dos pasos (sin diálogos del navegador). */
export function DeleteButton({ label, confirmLabel, onDelete }: { label: string; confirmLabel: string; onDelete: () => Promise<ActionResult> }) {
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      {armed ? (
        <>
          <Button
            variant="danger"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await onDelete();
                if (r && !r.ok) {
                  setError(r.error);
                  setArmed(false);
                }
              })
            }
          >
            {pending ? "Eliminando…" : confirmLabel}
          </Button>
          <Button variant="ghost" onClick={() => setArmed(false)}>Cancelar</Button>
        </>
      ) : (
        <Button variant="danger" onClick={() => { setArmed(true); setError(null); }}>{label}</Button>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
