import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GalleryGrid } from "@/components/public/gallery-grid";
import { JsonLd } from "@/components/public/json-ld";
import { loadMoreImages } from "../../../actions";
import { ogImageFor } from "@/server/public/og";
import { getGalleryPage, getPublicRoutes } from "@/server/public/queries";

const PLACEHOLDER = "__vacio__";
type Params = PageProps<"/portafolio/[category]/[gallery]">["params"];

export async function generateStaticParams() {
  const { galleries } = await getPublicRoutes();
  return galleries.length
    ? galleries.map((g) => ({ category: g.category, gallery: g.slug }))
    : [{ category: PLACEHOLDER, gallery: PLACEHOLDER }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category, gallery: slug } = await params;
  const gallery = slug === PLACEHOLDER ? null : await getGalleryPage(category, slug);
  if (!gallery) return { title: "No encontrado", robots: { index: false } };
  const description =
    gallery.seoDescription ?? gallery.description?.slice(0, 160) ?? `${gallery.title}: fotografía de ${gallery.category.name.toLowerCase()} por Fot.drew.`;
  const cover = gallery.images[0];
  const url = `/portafolio/${gallery.category.slug}/${gallery.slug}`;
  return {
    title: gallery.seoTitle ?? `${gallery.title} · ${gallery.category.name}`,
    description,
    alternates: { canonical: url },
    openGraph: { title: gallery.title, description, type: "website", url, ...(cover ? { images: [ogImageFor(cover)] } : {}) },
    twitter: { card: "summary_large_image" },
  };
}

export default function GalleryPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      <GalleryContent params={params} />
    </Suspense>
  );
}

async function GalleryContent({ params }: { params: Params }) {
  const { category, gallery: slug } = await params;
  if (slug === PLACEHOLDER) notFound();
  const gallery = await getGalleryPage(category, slug);
  if (!gallery || gallery.images.length === 0) notFound();

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const pageUrl = `${siteUrl}/portafolio/${gallery.category.slug}/${gallery.slug}`;

  return (
    <div className="mx-auto max-w-[1920px] px-3 pt-32 md:px-8 md:pt-44">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ImageGallery",
          name: gallery.title,
          ...(gallery.description ? { description: gallery.description } : {}),
          url: pageUrl,
          numberOfItems: gallery.total,
          image: gallery.images.slice(0, 10).map((img) => ({
            "@type": "ImageObject",
            contentUrl: ogImageFor(img).url,
            ...(img.alt ? { caption: img.alt } : {}),
            width: img.width,
            height: img.height,
          })),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Portafolio", item: `${siteUrl}/portafolio` },
            { "@type": "ListItem", position: 2, name: gallery.category.name, item: `${siteUrl}/portafolio/${gallery.category.slug}` },
            { "@type": "ListItem", position: 3, name: gallery.title, item: pageUrl },
          ],
        }}
      />
      <div className="px-2 md:px-2">
        <nav aria-label="Ruta" className="eyebrow flex gap-2">
          <Link href="/portafolio" className="link-underline">Portafolio</Link>
          <span aria-hidden>/</span>
          <Link href={`/portafolio/${gallery.category.slug}`} className="link-underline">{gallery.category.name}</Link>
        </nav>
        <header className="mb-14 mt-4 grid gap-6 md:mb-20 md:grid-cols-12">
          <h1 className="font-serif text-title tracking-tight md:col-span-7">{gallery.title}</h1>
          {gallery.description && (
            <p className="self-end text-base leading-relaxed text-ink-soft whitespace-pre-line md:col-span-4 md:col-start-9">
              {gallery.description}
            </p>
          )}
        </header>
      </div>
      <GalleryGrid
        galleryId={gallery.id}
        initialImages={gallery.images}
        initialCursor={gallery.nextCursor}
        total={gallery.total}
        loadMore={loadMoreImages}
      />
    </div>
  );
}
