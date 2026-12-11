import "server-only";
import { db } from "@/server/db";
import { UserError } from "@/server/action-result";
import type { GalleryInput } from "@/lib/validation/content";
import { Prisma } from "@/generated/prisma/client";
import { assertSameSet } from "@/server/categories/service";

export async function listGalleriesForAdmin() {
  return db.category.findMany({
    orderBy: [{ position: "asc" }],
    select: {
      id: true,
      name: true,
      published: true,
      galleries: {
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          published: true,
          coverImageId: true,
          _count: { select: { images: true } },
        },
      },
    },
  });
}

export async function getGalleryForAdmin(id: string) {
  return db.gallery.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      published: true,
      seoTitle: true,
      seoDescription: true,
      coverImageId: true,
      categoryId: true,
      category: { select: { slug: true, name: true } },
    },
  });
}

function uniqueSlugError(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    throw new UserError("Ya existe una galería con esa dirección (slug) en esta categoría.");
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
    throw new UserError("La categoría elegida no existe.");
  }
  throw err;
}

export async function createGallery(input: GalleryInput) {
  const last = await db.gallery.aggregate({ where: { categoryId: input.categoryId }, _max: { position: true } });
  try {
    return await db.gallery.create({ data: { ...input, position: (last._max.position ?? -1) + 1 }, select: { id: true } });
  } catch (err) {
    uniqueSlugError(err);
  }
}

export async function updateGallery(id: string, input: GalleryInput) {
  try {
    return await db.gallery.update({ where: { id }, data: input, select: { id: true } });
  } catch (err) {
    uniqueSlugError(err);
  }
}

export async function setGalleryCover(id: string, imageId: string | null) {
  if (imageId) {
    const ok = await db.image.count({ where: { id: imageId, galleryId: id, status: "READY" } });
    if (!ok) throw new UserError("La portada debe ser una foto lista de esta galería.");
  }
  await db.gallery.update({ where: { id }, data: { coverImageId: imageId } });
}

/** Solo se puede borrar una galería vacía (las fotos se borran o mueven antes). */
export async function deleteGallery(id: string) {
  const images = await db.image.count({ where: { galleryId: id } });
  if (images > 0) throw new UserError(`La galería tiene ${images} foto(s). Elimínalas o muévelas antes.`);
  await db.gallery.delete({ where: { id } });
}

export async function reorderGalleries(categoryId: string, ids: string[]) {
  const existing = await db.gallery.findMany({ where: { categoryId }, select: { id: true } });
  assertSameSet(ids, existing.map((g) => g.id));
  await db.$transaction(ids.map((id, position) => db.gallery.update({ where: { id }, data: { position } })));
}
