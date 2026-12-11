import { z } from "zod";
import { RESERVED_SLUGS, SLUG_PATTERN } from "@/lib/slug";

/** Texto de una línea: recorta espacios y elimina caracteres de control. */
/** Campos ausentes (undefined/null) se tratan como cadena vacía. */
const str = () => z.preprocess((v) => (v === undefined || v === null ? "" : v), z.string());

export const line = (max: number) =>
  str()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, "").trim())
    .pipe(z.string().max(max, `Máximo ${max} caracteres`));

/** Texto multilínea: conserva saltos de línea, elimina otros caracteres de control. */
export const multiline = (max: number) =>
  str()
    .transform((s) => s.replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim())
    .pipe(z.string().max(max, `Máximo ${max} caracteres`));

export const optionalLine = (max: number) =>
  line(max).transform((s) => (s.length ? s : null));

export const optionalMultiline = (max: number) =>
  multiline(max).transform((s) => (s.length ? s : null));

export const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Obligatorio")
  .max(80)
  .regex(SLUG_PATTERN, "Solo letras minúsculas, números y guiones")
  .refine((s) => !RESERVED_SLUGS.has(s), "Esta dirección está reservada");

export const id = z.string().min(1).max(40).regex(/^[a-z0-9]+$/i, "Identificador inválido");

/** Checkbox de formulario HTML: "on" / "true" → true; ausente → false. */
export const checkbox = z.preprocess(
  (v) => v === true || v === "on" || v === "true",
  z.boolean(),
);

export const httpUrl = z
  .url({ protocol: /^https?$/, message: "Debe ser una URL http(s) válida" })
  .max(300);
