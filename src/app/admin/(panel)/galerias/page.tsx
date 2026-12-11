import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { buttonClass } from "@/components/ui/button";
import { requireAdmin } from "@/server/auth/session";
import { listGalleriesForAdmin } from "@/server/galleries/service";
import { GalleriesSortable } from "./sortable";

export const instant = false;
export const metadata = { title: "Galerías" };

export default async function GalleriesPage() {
  await requireAdmin();
  const categories = await listGalleriesForAdmin();
  return (
    <>
      <PageHeader
        title="Galerías y fotos"
        description="Entra en una galería para subir y organizar sus fotos. Arrastra para cambiar el orden dentro de cada categoría."
        actions={<Link href="/admin/galerias/nueva" className={buttonClass()}>Nueva galería</Link>}
      />
      <div className="space-y-10">
        {categories.map((c) => (
          <section key={c.id}>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-serif text-2xl">{c.name}</h2>
              <Link href={`/admin/galerias/nueva?categoria=${c.id}`} className="text-sm underline">+ Galería</Link>
            </div>
            {c.galleries.length === 0 ? (
              <p className="border border-dashed border-line p-4 text-sm text-muted">Sin galerías en esta categoría.</p>
            ) : (
              <GalleriesSortable
                categoryId={c.id}
                items={c.galleries.map((g) => ({ id: g.id, title: g.title, slug: g.slug, published: g.published, images: g._count.images }))}
              />
            )}
          </section>
        ))}
      </div>
    </>
  );
}
