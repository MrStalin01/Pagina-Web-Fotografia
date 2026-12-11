"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteMessageAction, setMessageStatusAction } from "@/server/contact/actions";

export function MessageActions({ id, status }: { id: string; status: "NEW" | "READ" | "ARCHIVED" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const act = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {status === "NEW" && <Button size="sm" variant="secondary" disabled={pending} onClick={() => act(() => setMessageStatusAction(id, "READ"))}>Marcar como leído</Button>}
      {status !== "ARCHIVED" ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => act(() => setMessageStatusAction(id, "ARCHIVED"))}>Archivar</Button>
      ) : (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => act(() => setMessageStatusAction(id, "READ"))}>Devolver a la bandeja</Button>
      )}
      {confirm ? (
        <>
          <Button size="sm" variant="danger" disabled={pending} onClick={() => act(() => deleteMessageAction(id))}>Confirmar eliminación</Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Cancelar</Button>
        </>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>Eliminar</Button>
      )}
    </div>
  );
}
