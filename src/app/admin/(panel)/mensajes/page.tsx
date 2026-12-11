import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { MessageActions } from "./message-actions";

export const instant = false;
export const metadata = { title: "Mensajes" };

const PAGE = 30;

export default async function MessagesPage({ searchParams }: PageProps<"/admin/mensajes">) {
  await requireAdmin();
  const sp = await searchParams;
  const archived = sp.ver === "archivados";
  const page = Math.max(1, Number(sp.p) || 1);
  const where = archived ? { status: "ARCHIVED" as const } : { status: { in: ["NEW" as const, "READ" as const] } };
  const [messages, total] = await Promise.all([
    db.contactMessage.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    db.contactMessage.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <PageHeader
        title="Mensajes"
        description="Mensajes recibidos desde el formulario de contacto."
        actions={
          <Link href={archived ? "/admin/mensajes" : "/admin/mensajes?ver=archivados"} className="text-sm underline">
            {archived ? "Ver bandeja de entrada" : "Ver archivados"}
          </Link>
        }
      />
      {messages.length === 0 ? (
        <p className="text-sm text-muted">{archived ? "No hay mensajes archivados." : "No hay mensajes."}</p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={`border bg-white/60 p-5 ${m.status === "NEW" ? "border-ink" : "border-line"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">
                  {m.status === "NEW" && <span className="mr-2 bg-ink px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-paper">Nuevo</span>}
                  {m.name} · <a className="underline" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject ?? "Tu mensaje en Fot.drew"}`)}`}>{m.email}</a>
                </p>
                <time className="text-xs text-muted" dateTime={m.createdAt.toISOString()}>
                  {m.createdAt.toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" })}
                </time>
              </div>
              {m.subject && <p className="mt-2 text-sm font-medium">{m.subject}</p>}
              <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{m.message}</p>
              <MessageActions id={m.id} status={m.status} />
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav className="mt-6 flex gap-4 text-sm" aria-label="Paginación">
          {page > 1 && <Link className="underline" href={`?${new URLSearchParams({ ...(archived ? { ver: "archivados" } : {}), p: String(page - 1) })}`}>← Anteriores</Link>}
          <span className="text-muted">Página {page} de {pages}</span>
          {page < pages && <Link className="underline" href={`?${new URLSearchParams({ ...(archived ? { ver: "archivados" } : {}), p: String(page + 1) })}`}>Siguientes →</Link>}
        </nav>
      )}
    </>
  );
}
