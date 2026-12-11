import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryForm } from "@/components/admin/category-form";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { requireAdmin } from "@/server/auth/session";
import { updateCategoryAction } from "@/server/categories/actions";
import { db } from "@/server/db";
import { CategoryDanger } from "./danger";
import { CoverPicker } from "@/components/admin/cover-picker";
import { setCategoryCoverAction } from "@/server/categories/actions";

export const instant = false;
export const metadata = { title: "Editar categoría" };

export default async function EditCategoryPage({ params }: PageProps<"/admin/categorias/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const category = await db.category.findUnique({
    where: { id },
    include: { galleries: { orderBy: { position: "asc" }, select: { id: true, title: true, _count: { select: { images: true } } } } },
  });
  if (!category) notFound();
  const candidates = await db.image.findMany({
    where: { status: "READY", gallery: { categoryId: id } },
    orderBy: [{ featured: "desc" }, { position: "asc" }],
    take: 60,
    select: { id: true, version: true, widths: true, alt: true, blurDataUrl: true },
  });

  return (
    <>
      <PageHeader title={category.name} description={<Link className="underline" href="/admin/categorias">← Categorías</Link>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel title="Datos">
          <CategoryForm action={updateCategoryAction.bind(null, id)} initial={category} submitLabel="Guardar cambios" />
        </Panel>
        <div className="space-y-6">
          <Panel title="Galerías">
            {category.galleries.length === 0 ? (
              <p className="text-sm text-muted">Sin galerías.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {category.galleries.map((g) => (
                  <li key={g.id}>
                    <Link href={`/admin/galerias/${g.id}`} className="underline">{g.title}</Link>{" "}
                    <span className="text-muted">({g._count.images})</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/admin/galerias/nueva?categoria=${id}`} className="mt-3 inline-block text-sm underline">+ Nueva galería en esta categoría</Link>
          </Panel>
          <Panel title="Portada de la categoría">
            <CoverPicker
              current={category.coverImageId}
              candidates={candidates}
              onPick={setCategoryCoverAction.bind(null, id)}
              emptyText="Cuando subas fotos a esta categoría podrás elegir su portada. Sin elegir, se usa la portada de la primera galería."
            />
          </Panel>
          <Panel title="Eliminar">
            <CategoryDanger id={id} galleries={category.galleries.length} />
          </Panel>
        </div>
      </div>
    </>
  );
}
