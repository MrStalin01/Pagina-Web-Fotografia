import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { FeaturedSortable } from "./sortable";

export const instant = false;
export const metadata = { title: "Destacadas" };

export default async function FeaturedPage() {
  await requireAdmin();
  const images = await db.image.findMany({
    where: { featured: true },
    orderBy: [{ featuredPosition: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    select: { id: true, version: true, widths: true, alt: true, blurDataUrl: true, title: true, status: true, gallery: { select: { title: true } } },
  });
  return (
    <>
      <PageHeader
        title="Destacadas"
        description="Estas fotos forman «Trabajos seleccionados» en el inicio (se muestran hasta 18). Arrastra para ordenarlas. Para destacar fotos, márcalas dentro de su galería."
      />
      {images.length === 0 ? (
        <p className="text-sm text-muted">No hay fotos destacadas todavía.</p>
      ) : (
        <FeaturedSortable items={images.map((i) => ({ ...i, galleryTitle: i.gallery.title }))} />
      )}
    </>
  );
}
