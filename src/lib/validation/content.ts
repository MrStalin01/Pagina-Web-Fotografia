import { z } from "zod";
import { checkbox, httpUrl, id, line, multiline, optionalLine, optionalMultiline, slug } from "./common";

export const categoryInput = z.object({
  name: line(60).pipe(z.string().min(1, "El nombre es obligatorio")),
  slug,
  description: optionalMultiline(600),
  published: checkbox,
  seoTitle: optionalLine(70),
  seoDescription: optionalLine(160),
});
export type CategoryInput = z.infer<typeof categoryInput>;

export const galleryInput = z.object({
  categoryId: id,
  title: line(100).pipe(z.string().min(1, "El título es obligatorio")),
  slug,
  description: optionalMultiline(2000),
  published: checkbox,
  seoTitle: optionalLine(70),
  seoDescription: optionalLine(160),
});
export type GalleryInput = z.infer<typeof galleryInput>;

export const imageMetaInput = z.object({
  title: optionalLine(120),
  alt: line(200),
  description: optionalMultiline(1000),
  featured: checkbox,
});
export type ImageMetaInput = z.infer<typeof imageMetaInput>;

/** Nuevo orden: lista completa de ids en el orden deseado. */
export const reorderInput = z.object({
  ids: z.array(id).min(1).max(5000),
});

export const moveImagesInput = z.object({
  imageIds: z.array(id).min(1).max(500),
  targetGalleryId: id,
});

export const socialLink = z.object({
  label: line(40).pipe(z.string().min(1)),
  url: httpUrl,
});

export const aboutFact = z.object({
  label: line(40).pipe(z.string().min(1)),
  value: line(120).pipe(z.string().min(1)),
});

export const siteTextsInput = z.object({
  siteName: line(60).pipe(z.string().min(1)),
  tagline: line(120),
  heroTitle: line(120),
  heroSubtitle: line(240),
  introTitle: line(120),
  introText: multiline(2000),
  aboutTitle: line(120),
  aboutText: multiline(6000),
  seoTitle: line(70),
  seoDescription: line(160),
});
export type SiteTextsInput = z.infer<typeof siteTextsInput>;

export const aboutFactsInput = z.array(aboutFact).max(12);

export const contactSettingsInput = z.object({
  contactIntro: multiline(1000),
  contactEmail: z.union([z.literal(""), z.email("Email inválido").max(200)]),
  contactPhone: line(40).pipe(z.string().regex(/^[0-9+()\s.-]*$/, "Teléfono inválido")),
  location: line(120),
  socialLinks: z.array(socialLink).max(10),
});
export type ContactSettingsInput = z.infer<typeof contactSettingsInput>;
