import { GalleryForm } from "@/components/admin/gallery-form";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { createGalleryAction } from "@/server/galleries/actions";

export const instant = false;
export const metadata = { title: "Nueva galería" };

export default async function NewGalleryPage({ searchParams }: PageProps<"/admin/galerias/nueva">) {
  await requireAdmin();
  const { categoria } = await searchParams;
  const categories = await db.category.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true, slug: true } });
  const preselected = typeof categoria === "string" && categories.some((c) => c.id === categoria) ? categoria : undefined;
  return (
    <>
      <PageHeader title="Nueva galería" description="Después de crearla podrás subir sus fotos." />
      <GalleryForm action={createGalleryAction} categories={categories} initial={{ categoryId: preselected }} submitLabel="Crear galería" />
    </>
  );
}
