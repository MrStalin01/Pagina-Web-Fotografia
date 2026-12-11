import Link from "next/link";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { buttonClass } from "@/components/ui/button";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";

export const instant = false;

export default async function AdminHome() {
  await requireAdmin();
  const [ready, processing, failed, galleries, categories, newMessages, featured, hero] = await Promise.all([
    db.image.count({ where: { status: "READY" } }),
    db.image.count({ where: { status: { in: ["UPLOADING", "PROCESSING"] } } }),
    db.image.findMany({
      where: { status: "FAILED" },
      take: 10,
      orderBy: { updatedAt: "desc" },
      select: { id: true, originalFilename: true, error: true, gallery: { select: { id: true, title: true } } },
    }),
    db.gallery.count(),
    db.category.count(),
    db.contactMessage.count({ where: { status: "NEW" } }),
    db.image.count({ where: { featured: true, status: "READY" } }),
    db.heroSlide.count(),
  ]);

  const stats = [
    { label: "Fotos publicadas", value: ready },
    { label: "Galerías", value: galleries },
    { label: "Categorías", value: categories },
    { label: "Mensajes nuevos", value: newMessages, href: "/admin/mensajes" },
  ];

  return (
    <>
      <PageHeader
        title="Resumen"
        actions={
          <Link href="/admin/galerias" className={buttonClass("primary")}>
            Subir fotografías
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => {
          const body = (
            <>
              <p className="font-serif text-4xl">{s.value}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.12em] text-muted">{s.label}</p>
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="border border-line bg-white/60 p-5 hover:border-ink">{body}</Link>
          ) : (
            <div key={s.label} className="border border-line bg-white/60 p-5">{body}</div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Estado de la web">
          <ul className="space-y-2 text-sm">
            <li>{hero > 0 ? `Portada: ${hero} foto(s).` : <>La portada no tiene fotos. <Link className="underline" href="/admin/portada">Elegir fotos de portada</Link></>}</li>
            <li>{featured > 0 ? `Destacadas: ${featured} foto(s).` : <>No hay fotos destacadas. <Link className="underline" href="/admin/destacadas">Elegir destacadas</Link></>}</li>
            {processing > 0 && <li>{processing} foto(s) subiéndose o procesándose.</li>}
          </ul>
        </Panel>
        {failed.length > 0 && (
          <Panel title="Fotos con error de procesado">
            <ul className="space-y-2 text-sm">
              {failed.map((f) => (
                <li key={f.id}>
                  <Link href={`/admin/galerias/${f.gallery.id}`} className="underline">{f.originalFilename}</Link>{" "}
                  <span className="text-muted">en {f.gallery.title}: {f.error ?? "error desconocido"}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}
