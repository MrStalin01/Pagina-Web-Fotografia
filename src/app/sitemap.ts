import type { MetadataRoute } from "next";
import { getPublicRoutes } from "@/server/public/queries";

/** Sitemap con todas las páginas públicas indexables (categorías y galerías con fotos). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const { categories, galleries } = await getPublicRoutes();
  const latest = [...categories.map((c) => c.updatedAt)].sort((a, b) => b.getTime() - a.getTime())[0];
  return [
    { url: `${base}/`, lastModified: latest, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/portafolio`, lastModified: latest, changeFrequency: "weekly", priority: 0.9 },
    ...categories.map((c) => ({ url: `${base}/portafolio/${c.slug}`, lastModified: c.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...galleries.map((g) => ({ url: `${base}/portafolio/${g.category}/${g.slug}`, lastModified: g.updatedAt, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${base}/sobre-mi`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/contacto`, changeFrequency: "yearly", priority: 0.5 },
  ];
}
