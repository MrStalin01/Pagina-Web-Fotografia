"use client";

import { useActionState, useTransition, useState } from "react";
import { Panel } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { changePassword, revokeOtherSessions } from "@/server/auth/actions";

export function AccountForms() {
  const [state, action, pending] = useActionState(changePassword, null);
  const [revokeMsg, setRevokeMsg] = useState<string | null>(null);
  const [revoking, startRevoke] = useTransition();
  const fe = state && !state.ok ? state.fieldErrors ?? {} : {};

  return (
    <Panel title="Cambiar contraseña">
      <form action={action} className="space-y-4">
        <Field label="Contraseña actual" error={fe.currentPassword}>
          <Input name="currentPassword" type="password" autoComplete="current-password" required invalid={!!fe.currentPassword} />
        </Field>
        <Field label="Nueva contraseña" hint="Mínimo 12 caracteres" error={fe.newPassword}>
          <Input name="newPassword" type="password" autoComplete="new-password" required minLength={12} invalid={!!fe.newPassword} />
        </Field>
        <Field label="Repite la nueva contraseña" error={fe.confirm}>
          <Input name="confirm" type="password" autoComplete="new-password" required invalid={!!fe.confirm} />
        </Field>
        {state && <p role="status" className={`text-sm ${state.ok ? "text-ok" : "text-danger"}`}>{state.ok ? state.message : state.error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Cambiar contraseña"}</Button>
          <Button
            variant="secondary"
            disabled={revoking}
            onClick={() =>
              startRevoke(async () => {
                const r = await revokeOtherSessions();
                setRevokeMsg(r.ok ? (r.message ?? "Hecho") : r.error);
              })
            }
          >
            Cerrar las demás sesiones
          </Button>
        </div>
        {revokeMsg && <p className="text-sm text-ink-soft">{revokeMsg}</p>}
      </form>
    </Panel>
  );
}
