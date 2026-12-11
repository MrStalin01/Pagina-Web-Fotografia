"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { galleryInput, reorderInput } from "@/lib/validation/content";
import { id as idSchema } from "@/lib/validation/common";
import { assertAdmin } from "@/server/auth/session";
import { fromZodError, safely, type ActionResult } from "@/server/action-result";
import { refreshPublicSite } from "@/server/revalidate";
import * as service from "./service";

export async function createGalleryAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  let createdId: string | undefined;
  const result = await safely(async () => {
    await assertAdmin();
    const parsed = galleryInput.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    const created = await service.createGallery(parsed.data);
    createdId = created?.id;
    refreshPublicSite();
    return { ok: true };
  });
  if (result.ok && createdId) redirect(`/admin/galerias/${createdId}`);
  return result;
}

export async function updateGalleryAction(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    const parsed = galleryInput.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    await service.updateGallery(id, parsed.data);
    refreshPublicSite();
    return { ok: true, message: "Cambios guardados." };
  });
}

export async function deleteGalleryAction(id: string): Promise<ActionResult> {
  const result = await safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    await service.deleteGallery(id);
    refreshPublicSite();
    return { ok: true };
  });
  if (result.ok) redirect("/admin/galerias");
  return result;
}

export async function reorderGalleriesAction(categoryId: string, ids: string[]): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(categoryId);
    const parsed = reorderInput.parse({ ids });
    await service.reorderGalleries(categoryId, parsed.ids);
    refreshPublicSite();
    return { ok: true };
  });
}

export async function setGalleryCoverAction(id: string, imageId: string | null): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    z.union([idSchema, z.null()]).parse(imageId);
    await service.setGalleryCover(id, imageId);
    refreshPublicSite();
    return { ok: true, message: "Portada de la galería actualizada." };
  });
}
