import { pickWidth, variantUrl } from "@/lib/images";

/** Imagen Open Graph a partir de una foto publicada (WebP de ~1600 px). */
export function ogImageFor(img: { id: string; version: number; widths: number[]; width?: number; height?: number; alt?: string }) {
  const w = pickWidth(img.widths, 1600);
  const h = img.width && img.height ? Math.round((w * img.height) / img.width) : undefined;
  return { url: variantUrl(img.id, img.version, w, "webp"), width: w, ...(h ? { height: h } : {}), alt: img.alt ?? "" };
}
