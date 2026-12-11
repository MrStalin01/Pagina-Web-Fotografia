"use server";

import { z } from "zod";
import { imageMetaInput, moveImagesInput, reorderInput } from "@/lib/validation/content";
import { id as idSchema } from "@/lib/validation/common";
import { assertAdmin } from "@/server/auth/session";
import { fromZodError, safely, type ActionResult } from "@/server/action-result";
import { refreshPublicSite } from "@/server/revalidate";
import * as service from "./service";

const idList = z.array(idSchema).min(1).max(500);

export async function updateImageMetaAction(id: string, input: unknown): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    const parsed = imageMetaInput.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    await service.updateImageMeta(id, parsed.data);
    refreshPublicSite();
    return { ok: true, message: "Guardado." };
  });
}

export async function setFeaturedAction(ids: string[], featured: boolean): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    await service.setFeatured(idList.parse(ids), z.boolean().parse(featured));
    refreshPublicSite();
    return { ok: true };
  });
}

export async function reorderImagesAction(galleryId: string, ids: string[]): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(galleryId);
    const parsed = reorderInput.parse({ ids });
    await service.reorderImages(galleryId, parsed.ids);
    refreshPublicSite();
    return { ok: true };
  });
}

export async function reorderFeaturedAction(ids: string[]): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    const parsed = reorderInput.parse({ ids });
    await service.reorderFeatured(parsed.ids);
    refreshPublicSite();
    return { ok: true };
  });
}

export async function moveImagesAction(imageIds: string[], targetGalleryId: string): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    const parsed = moveImagesInput.parse({ imageIds, targetGalleryId });
    await service.moveImages(parsed.imageIds, parsed.targetGalleryId);
    refreshPublicSite();
    return { ok: true, message: `${parsed.imageIds.length} foto(s) movidas.` };
  });
}

export async function deleteImagesAction(ids: string[]): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    const n = await service.deleteImages(idList.parse(ids));
    refreshPublicSite();
    return { ok: true, message: `${n} foto(s) eliminadas.` };
  });
}

export async function setHeroSlidesAction(ids: string[]): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    await service.setHeroSlides(z.array(idSchema).max(6, "Máximo 6 fotos en la portada").parse(ids));
    refreshPublicSite();
    return { ok: true, message: "Portada guardada." };
  });
}

export async function refreshAfterUploadsAction(): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    refreshPublicSite();
    return { ok: true };
  });
}
