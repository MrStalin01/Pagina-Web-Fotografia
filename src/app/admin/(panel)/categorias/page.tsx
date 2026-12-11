import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { CategoriesSortable } from "./sortable";
import { buttonClass } from "@/components/ui/button";
import { requireAdmin } from "@/server/auth/session";
import { listCategoriesForAdmin } from "@/server/categories/service";

export const instant = false;
export const metadata = { title: "Categorías" };

export default async function CategoriesPage() {
  await requireAdmin();
  const categories = await listCategoriesForAdmin();
  return (
    <>
      <PageHeader
        title="Categorías"
        description="Arrastra para cambiar el orden en que aparecen en la web. Una categoría solo se muestra si está publicada y tiene fotos."
        actions={<Link href="/admin/categorias/nueva" className={buttonClass()}>Nueva categoría</Link>}
      />
      {categories.length === 0 ? (
        <p className="text-sm text-muted">No hay categorías todavía.</p>
      ) : (
        <CategoriesSortable items={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, published: c.published, galleries: c._count.galleries }))} />
      )}
    </>
  );
}
