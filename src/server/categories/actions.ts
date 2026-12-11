"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { categoryInput, reorderInput } from "@/lib/validation/content";
import { id as idSchema } from "@/lib/validation/common";
import { assertAdmin } from "@/server/auth/session";
import { fromZodError, safely, type ActionResult } from "@/server/action-result";
import { refreshPublicSite } from "@/server/revalidate";
import * as service from "./service";

export async function createCategoryAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  let createdId: string | undefined;
  const result = await safely(async () => {
    await assertAdmin();
    const parsed = categoryInput.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    const created = await service.createCategory(parsed.data);
    createdId = created?.id;
    refreshPublicSite();
    return { ok: true };
  });
  if (result.ok && createdId) redirect(`/admin/categorias/${createdId}`);
  return result;
}

export async function updateCategoryAction(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    const parsed = categoryInput.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    await service.updateCategory(id, parsed.data);
    refreshPublicSite();
    return { ok: true, message: "Cambios guardados." };
  });
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const result = await safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    await service.deleteCategory(id);
    refreshPublicSite();
    return { ok: true };
  });
  if (result.ok) redirect("/admin/categorias");
  return result;
}

export async function reorderCategoriesAction(ids: string[]): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    const parsed = reorderInput.parse({ ids });
    await service.reorderCategories(parsed.ids);
    refreshPublicSite();
    return { ok: true };
  });
}

export async function setCategoryCoverAction(id: string, imageId: string | null): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    z.union([idSchema, z.null()]).parse(imageId);
    await service.setCategoryCover(id, imageId);
    refreshPublicSite();
    return { ok: true, message: "Portada actualizada." };
  });
}
