/**
 * Convierte un texto en un slug de URL limpio: "Retratos de Estudio" → "retratos-de-estudio".
 * Quita tildes y cualquier carácter que no sea a-z, 0-9 o guion.
 */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ñ/g, "n")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Slugs que no pueden usarse porque chocan con rutas de la web. */
export const RESERVED_SLUGS = new Set(["admin", "api", "sobre-mi", "contacto", "portafolio", "foto", "sitemap", "robots"]);
