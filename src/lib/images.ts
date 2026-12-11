/**
 * Utilidades de imagen compartidas por servidor y navegador.
 * Las claves de los derivados son predecibles, por eso la base de datos solo guarda
 * los anchos generados y la versión, no una URL por variante.
 */

/** Anchos que genera el procesado (px). Nunca se amplía el original. */
export const VARIANT_WIDTHS = [480, 960, 1600, 2400, 3200] as const;
export const VARIANT_FORMATS = ["avif", "webp"] as const;
export type VariantFormat = (typeof VARIANT_FORMATS)[number];

export function derivedPrefix(imageId: string, version: number) {
  return `derived/${imageId}/v${version}/`;
}

export function derivedKey(imageId: string, version: number, width: number, format: VariantFormat) {
  return `${derivedPrefix(imageId, version)}${width}.${format}`;
}

export function originalKey(imageId: string, version: number, ext: string) {
  return `originals/${imageId}/${version}.${ext}`;
}

/** Anchos que realmente se generan para una foto de `sourceWidth` px. */
export function widthsFor(sourceWidth: number): number[] {
  const widths: number[] = VARIANT_WIDTHS.filter((w) => w < sourceWidth);
  // Siempre incluimos el tamaño original (limitado al mayor de la lista) para no perder resolución.
  const top = Math.min(sourceWidth, VARIANT_WIDTHS[VARIANT_WIDTHS.length - 1]);
  if (!widths.includes(top)) widths.push(top);
  return widths;
}

export function imagesBaseUrl() {
  return (process.env.NEXT_PUBLIC_IMAGES_URL ?? "").replace(/\/+$/, "");
}

export function variantUrl(imageId: string, version: number, width: number, format: VariantFormat) {
  return `${imagesBaseUrl()}/${derivedKey(imageId, version, width, format)}`;
}

export function srcSet(img: { id: string; version: number; widths: number[] }, format: VariantFormat) {
  return [...img.widths]
    .sort((a, b) => a - b)
    .map((w) => `${variantUrl(img.id, img.version, w, format)} ${w}w`)
    .join(", ");
}

/** Mejor ancho disponible que no supere `target` (o el menor si ninguno cabe). */
export function pickWidth(widths: number[], target: number) {
  const sorted = [...widths].sort((a, b) => a - b);
  let best = sorted[0];
  for (const w of sorted) if (w <= target) best = w;
  return best;
}

/** Datos mínimos de una foto que necesita la web pública. */
export type PublicImage = {
  id: string;
  version: number;
  widths: number[];
  width: number;
  height: number;
  blurDataUrl: string | null;
  alt: string;
  title: string | null;
  description: string | null;
};
