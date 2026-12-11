import { PageHeader, Panel } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/admin/login/actions";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { AccountForms } from "./account-forms";

export const instant = false;

export default async function AccountPage() {
  const session = await requireAdmin();
  const sessions = await db.session.findMany({
    where: { userId: session.user.id, expiresAt: { gt: new Date() } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, userAgent: true, updatedAt: true, token: true },
  });
  return (
    <>
      <PageHeader title="Cuenta" description={session.user.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <AccountForms />
        <Panel title={`Sesiones abiertas (${sessions.length})`}>
          <ul className="space-y-2 text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="flex justify-between gap-4">
                <span className="truncate text-ink-soft">{s.userAgent ?? "Dispositivo desconocido"}</span>
                <span className="shrink-0 text-muted">
                  {s.token === session.session.token ? "esta sesión" : s.updatedAt.toLocaleDateString("es-ES")}
                </span>
              </li>
            ))}
          </ul>
          <form action={logout} className="mt-6">
            <Button type="submit" variant="secondary">Cerrar sesión</Button>
          </form>
        </Panel>
      </div>
    </>
  );
}
