import Link from "next/link";
import { notFound } from "next/navigation";
import { GalleryForm } from "@/components/admin/gallery-form";
import { ImageManager } from "@/components/admin/image-manager";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { Uploader } from "@/components/admin/uploader";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { updateGalleryAction } from "@/server/galleries/actions";
import { getGalleryForAdmin } from "@/server/galleries/service";
import { listGalleryImages } from "@/server/images/service";
import { uploadLimits } from "@/server/images/limits";
import { GalleryDanger } from "./danger";

export const instant = false;
export const metadata = { title: "Galería" };

export default async function GalleryAdminPage({ params }: PageProps<"/admin/galerias/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const gallery = await getGalleryForAdmin(id);
  if (!gallery) notFound();
  const [images, categories, otherGalleries] = await Promise.all([
    listGalleryImages(id),
    db.category.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true, slug: true } }),
    db.gallery.findMany({
      where: { NOT: { id } },
      orderBy: [{ category: { position: "asc" } }, { position: "asc" }],
      select: { id: true, title: true, category: { select: { name: true } } },
    }),
  ]);
  const { maxBytes, maxFilesPerBatch } = uploadLimits();
  const publicUrl = `/portafolio/${gallery.category.slug}/${gallery.slug}`;

  return (
    <>
      <PageHeader
        title={gallery.title}
        description={
          <>
            <Link href="/admin/galerias" className="underline">← Galerías</Link> · {gallery.category.name} ·{" "}
            <Link href={publicUrl} target="_blank" className="underline">Ver en la web ↗</Link>
            {!gallery.published && " · oculta"}
          </>
        }
      />
      <div className="space-y-8">
        <Uploader galleryId={id} maxBytes={maxBytes} maxFiles={maxFilesPerBatch} />
        <ImageManager
          galleryId={id}
          coverImageId={gallery.coverImageId}
          images={images}
          maxBytes={maxBytes}
          galleries={otherGalleries.map((g) => ({ id: g.id, label: `${g.category.name} · ${g.title}` }))}
        />
        <details className="border border-line bg-white/60">
          <summary className="cursor-pointer px-5 py-4 text-sm font-semibold uppercase tracking-[0.12em] text-ink-soft">
            Datos de la galería
          </summary>
          <div className="px-5 pb-6">
            <GalleryForm action={updateGalleryAction.bind(null, id)} categories={categories} initial={gallery} submitLabel="Guardar cambios" />
          </div>
        </details>
        <Panel title="Eliminar galería">
          <GalleryDanger id={id} images={images.length} />
        </Panel>
      </div>
    </>
  );
}
