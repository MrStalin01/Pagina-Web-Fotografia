import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db";
import type { PublicImage } from "@/lib/images";
import { aboutFactsSchema, socialLinksSchema } from "@/server/settings/types";
import { CONTENT_TAG } from "./cache-tags";

/** Tamaño de página de las galerías (carga progresiva). */
export const GALLERY_PAGE_SIZE = 24;

const publicImageSelect = {
  id: true,
  version: true,
  widths: true,
  width: true,
  height: true,
  blurDataUrl: true,
  alt: true,
  title: true,
  description: true,
} as const;

/** Condición de visibilidad pública de una foto: lista y en galería y categoría publicadas. */
const visibleImage = {
  status: "READY",
  width: { not: null },
  height: { not: null },
  gallery: { published: true, category: { published: true } },
} as const;

type RawImage = {
  id: string;
  version: number;
  widths: number[];
  width: number | null;
  height: number | null;
  blurDataUrl: string | null;
  alt: string;
  title: string | null;
  description: string | null;
};

function toPublic(img: RawImage): PublicImage {
  return { ...img, width: img.width ?? 1, height: img.height ?? 1 };
}

function cached() {
  cacheLife("days");
  cacheTag(CONTENT_TAG);
}

export async function getSettings() {
  "use cache";
  cached();
  const s = await db.siteSettings.findUnique({ where: { id: 1 } });
  const base = s ?? (await db.siteSettings.create({ data: { id: 1 } }));
  const aboutImage = base.aboutImageId
    ? await db.image.findFirst({ where: { id: base.aboutImageId, status: "READY" }, select: publicImageSelect })
    : null;
  return {
    ...base,
    socialLinks: socialLinksSchema.parse(base.socialLinks),
    aboutFacts: aboutFactsSchema.parse(base.aboutFacts),
    aboutImage: aboutImage ? toPublic(aboutImage) : null,
  };
}
export type PublicSettings = Awaited<ReturnType<typeof getSettings>>;

/** Primera foto visible de cada galería, para usarla como portada por defecto. */
async function coversFor(galleries: { id: string; coverImageId: string | null }[]) {
  const explicitIds = galleries.map((g) => g.coverImageId).filter((x): x is string => !!x);
  const explicit = explicitIds.length
    ? await db.image.findMany({ where: { id: { in: explicitIds }, status: "READY" }, select: publicImageSelect })
    : [];
  const byId = new Map(explicit.map((i) => [i.id, i]));
  const result = new Map<string, PublicImage>();
  for (const g of galleries) {
    const chosen = (g.coverImageId && byId.get(g.coverImageId)) || null;
    if (chosen) result.set(g.id, toPublic(chosen));
  }
  const missing = galleries.filter((g) => !result.has(g.id));
  await Promise.all(
    missing.map(async (g) => {
      const first = await db.image.findFirst({
        where: { galleryId: g.id, status: "READY" },
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: publicImageSelect,
      });
      if (first) result.set(g.id, toPublic(first));
    }),
  );
  return result;
}

/** Categorías publicadas que tienen al menos una foto visible. */
export async function getPublicCategories() {
  "use cache";
  cached();
  const categories = await db.category.findMany({
    where: { published: true, galleries: { some: { published: true, images: { some: { status: "READY" } } } } },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      coverImageId: true,
      galleries: {
        where: { published: true, images: { some: { status: "READY" } } },
        orderBy: [{ position: "asc" }],
        select: { id: true, coverImageId: true },
        take: 1,
      },
    },
  });

  const explicitIds = categories.map((c) => c.coverImageId).filter((x): x is string => !!x);
  const explicit = explicitIds.length
    ? await db.image.findMany({ where: { id: { in: explicitIds }, ...visibleImage }, select: publicImageSelect })
    : [];
  const explicitById = new Map(explicit.map((i) => [i.id, toPublic(i)]));
  const galleryCovers = await coversFor(categories.flatMap((c) => c.galleries));

  return categories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    cover: (c.coverImageId && explicitById.get(c.coverImageId)) || (c.galleries[0] && galleryCovers.get(c.galleries[0].id)) || null,
  }));
}
export type PublicCategory = Awaited<ReturnType<typeof getPublicCategories>>[number];

export async function getHomeData() {
  "use cache";
  cached();
  const [slides, featured] = await Promise.all([
    db.heroSlide.findMany({
      where: { image: visibleImage },
      orderBy: { position: "asc" },
      take: 6,
      select: { image: { select: publicImageSelect } },
    }),
    db.image.findMany({
      where: { ...visibleImage, featured: true },
      orderBy: [{ featuredPosition: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      take: 18,
      select: {
        ...publicImageSelect,
        gallery: { select: { slug: true, title: true, category: { select: { slug: true, name: true } } } },
      },
    }),
  ]);
  return {
    hero: slides.map((s) => toPublic(s.image)),
    featured: featured.map(({ gallery, ...img }) => ({
      ...toPublic(img),
      href: `/portafolio/${gallery.category.slug}/${gallery.slug}`,
      galleryTitle: gallery.title,
      categoryName: gallery.category.name,
    })),
  };
}

export async function getCategoryPage(slug: string) {
  "use cache";
  cached();
  const category = await db.category.findFirst({
    where: { slug, published: true },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      seoTitle: true,
      seoDescription: true,
      updatedAt: true,
      galleries: {
        where: { published: true, images: { some: { status: "READY" } } },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          coverImageId: true,
          _count: { select: { images: { where: { status: "READY" } } } },
        },
      },
    },
  });
  if (!category) return null;
  const covers = await coversFor(category.galleries);
  return {
    ...category,
    galleries: category.galleries.map((g) => ({
      id: g.id,
      slug: g.slug,
      title: g.title,
      description: g.description,
      imageCount: g._count.images,
      cover: covers.get(g.id) ?? null,
    })),
  };
}

export async function getGalleryPage(categorySlug: string, gallerySlug: string) {
  "use cache";
  cached();
  const gallery = await db.gallery.findFirst({
    where: { slug: gallerySlug, published: true, category: { slug: categorySlug, published: true } },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      seoTitle: true,
      seoDescription: true,
      updatedAt: true,
      category: { select: { slug: true, name: true } },
      _count: { select: { images: { where: { status: "READY" } } } },
    },
  });
  if (!gallery) return null;
  const firstPage = await getGalleryImagesPage(gallery.id, null);
  return { ...gallery, total: gallery._count.images, ...firstPage };
}

/**
 * Página de fotos de una galería, ordenadas por posición. Paginación por cursor:
 * nunca se cargan todas las fotos de golpe.
 */
export async function getGalleryImagesPage(galleryId: string, cursor: string | null) {
  "use cache";
  cached();
  const rows = await db.image.findMany({
    where: { galleryId, ...visibleImage },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    take: GALLERY_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: publicImageSelect,
  });
  const hasMore = rows.length > GALLERY_PAGE_SIZE;
  const images = rows.slice(0, GALLERY_PAGE_SIZE).map(toPublic);
  return { images, nextCursor: hasMore ? images[images.length - 1].id : null };
}

/** Rutas para el sitemap y la generación estática. */
export async function getPublicRoutes() {
  "use cache";
  cached();
  const galleries = await db.gallery.findMany({
    where: { published: true, category: { published: true }, images: { some: { status: "READY" } } },
    select: { slug: true, updatedAt: true, category: { select: { slug: true, updatedAt: true } } },
  });
  const categories = new Map<string, Date>();
  for (const g of galleries) {
    const prev = categories.get(g.category.slug);
    const d = g.updatedAt > g.category.updatedAt ? g.updatedAt : g.category.updatedAt;
    if (!prev || d > prev) categories.set(g.category.slug, d);
  }
  return {
    categories: [...categories.entries()].map(([slug, updatedAt]) => ({ slug, updatedAt })),
    galleries: galleries.map((g) => ({ category: g.category.slug, slug: g.slug, updatedAt: g.updatedAt })),
  };
}
