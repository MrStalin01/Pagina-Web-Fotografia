"use server";

import { z } from "zod";
import { getGalleryImagesPage } from "@/server/public/queries";

const input = z.object({
  galleryId: z.string().regex(/^[a-z0-9]{1,40}$/i),
  cursor: z.string().regex(/^[a-z0-9]{1,40}$/i),
});

/** Carga la siguiente página de una galería pública (scroll progresivo). */
export async function loadMoreImages(galleryId: string, cursor: string) {
  const parsed = input.safeParse({ galleryId, cursor });
  if (!parsed.success) return { images: [], nextCursor: null };
  return getGalleryImagesPage(parsed.data.galleryId, parsed.data.cursor);
}
