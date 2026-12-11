"use server";

import { z } from "zod";
import { aboutFactsInput, contactSettingsInput, siteTextsInput } from "@/lib/validation/content";
import { id as idSchema } from "@/lib/validation/common";
import { assertAdmin } from "@/server/auth/session";
import { fromZodError, safely, UserError, type ActionResult } from "@/server/action-result";
import { db } from "@/server/db";
import { refreshPublicSite } from "@/server/revalidate";

export async function updateSiteTextsAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    const parsed = siteTextsInput.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    await db.siteSettings.upsert({ where: { id: 1 }, update: parsed.data, create: { id: 1, ...parsed.data } });
    refreshPublicSite();
    return { ok: true, message: "Textos guardados." };
  });
}

export async function updateAboutFactsAction(facts: unknown): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    const parsed = aboutFactsInput.safeParse(facts);
    if (!parsed.success) return fromZodError(parsed.error);
    await db.siteSettings.upsert({ where: { id: 1 }, update: { aboutFacts: parsed.data }, create: { id: 1, aboutFacts: parsed.data } });
    refreshPublicSite();
    return { ok: true, message: "Datos profesionales guardados." };
  });
}

export async function setAboutImageAction(imageId: string | null): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    z.union([idSchema, z.null()]).parse(imageId);
    if (imageId && !(await db.image.count({ where: { id: imageId, status: "READY" } }))) throw new UserError("La foto no está lista.");
    await db.siteSettings.upsert({ where: { id: 1 }, update: { aboutImageId: imageId }, create: { id: 1, aboutImageId: imageId } });
    refreshPublicSite();
    return { ok: true, message: "Foto de «Sobre mí» actualizada." };
  });
}

export async function updateContactSettingsAction(input: unknown): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    const parsed = contactSettingsInput.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    await db.siteSettings.upsert({ where: { id: 1 }, update: parsed.data, create: { id: 1, ...parsed.data } });
    refreshPublicSite();
    return { ok: true, message: "Datos de contacto guardados." };
  });
}
