import "server-only";
import { db } from "@/server/db";
import { UserError } from "@/server/action-result";
import type { CategoryInput } from "@/lib/validation/content";
import { Prisma } from "@/generated/prisma/client";

export async function listCategoriesForAdmin() {
  return db.category.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      published: true,
      position: true,
      _count: { select: { galleries: true } },
    },
  });
}

function uniqueSlugError(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    throw new UserError("Ya existe una categoría con esa dirección (slug).");
  }
  throw err;
}

export async function createCategory(input: CategoryInput) {
  const last = await db.category.aggregate({ _max: { position: true } });
  try {
    return await db.category.create({ data: { ...input, position: (last._max.position ?? -1) + 1 }, select: { id: true } });
  } catch (err) {
    uniqueSlugError(err);
  }
}

export async function updateCategory(id: string, input: CategoryInput) {
  try {
    return await db.category.update({ where: { id }, data: input, select: { id: true } });
  } catch (err) {
    uniqueSlugError(err);
  }
}

export async function setCategoryCover(id: string, imageId: string | null) {
  if (imageId) {
    const ok = await db.image.count({ where: { id: imageId, status: "READY", gallery: { categoryId: id } } });
    if (!ok) throw new UserError("La portada debe ser una foto de esta categoría.");
  }
  await db.category.update({ where: { id }, data: { coverImageId: imageId } });
}

/** Solo se puede borrar una categoría vacía: así nunca se pierden fotos por accidente. */
export async function deleteCategory(id: string) {
  const galleries = await db.gallery.count({ where: { categoryId: id } });
  if (galleries > 0) {
    throw new UserError(`La categoría tiene ${galleries} galería(s). Muévelas o elimínalas antes.`);
  }
  await db.category.delete({ where: { id } });
}

/** Aplica un orden completo (lista de ids) en una transacción. */
export async function reorderCategories(ids: string[]) {
  const existing = await db.category.findMany({ select: { id: true } });
  assertSameSet(ids, existing.map((c) => c.id));
  await db.$transaction(ids.map((id, position) => db.category.update({ where: { id }, data: { position } })));
}

export function assertSameSet(given: string[], actual: string[]) {
  const a = new Set(given);
  if (a.size !== given.length || a.size !== actual.length || actual.some((id) => !a.has(id))) {
    throw new UserError("El orden enviado no coincide con los elementos actuales. Recarga la página.");
  }
}
