import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CoverCard } from "@/components/public/category-card";
import { ogImageFor } from "@/server/public/og";
import { getCategoryPage, getPublicRoutes } from "@/server/public/queries";

const PLACEHOLDER = "__vacio__";

export async function generateStaticParams() {
  const { categories } = await getPublicRoutes();
  return categories.length ? categories.map((c) => ({ category: c.slug })) : [{ category: PLACEHOLDER }];
}

export async function generateMetadata({ params }: PageProps<"/portafolio/[category]">): Promise<Metadata> {
  const { category: slug } = await params;
  const category = slug === PLACEHOLDER ? null : await getCategoryPage(slug);
  if (!category) return { title: "No encontrado", robots: { index: false } };
  const description = category.seoDescription ?? category.description ?? `Fotografía de ${category.name.toLowerCase()} por Fot.drew.`;
  const cover = category.galleries[0]?.cover;
  return {
    title: category.seoTitle ?? category.name,
    description,
    alternates: { canonical: `/portafolio/${category.slug}` },
    openGraph: { title: category.name, description, type: "website", url: `/portafolio/${category.slug}`, ...(cover ? { images: [ogImageFor(cover)] } : {}) },
  };
}

export default function CategoryPage(props: PageProps<"/portafolio/[category]">) {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      <CategoryContent params={props.params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: Pick<PageProps<"/portafolio/[category]">, "params">) {
  const { category: slug } = await params;
  if (slug === PLACEHOLDER) notFound();
  const category = await getCategoryPage(slug);
  if (!category || category.galleries.length === 0) notFound();

  return (
    <div className="mx-auto max-w-[1800px] px-5 pt-32 md:px-10 md:pt-44">
      <nav aria-label="Ruta" className="eyebrow">
        <Link href="/portafolio" className="link-underline">Portafolio</Link>
      </nav>
      <header className="mb-16 mt-4 grid gap-6 md:mb-24 md:grid-cols-12">
        <h1 className="font-serif text-display tracking-tight md:col-span-7">{category.name}</h1>
        {category.description && (
          <p className="self-end text-lg leading-relaxed text-ink-soft whitespace-pre-line md:col-span-4 md:col-start-9">
            {category.description}
          </p>
        )}
      </header>
      <div className="grid gap-x-8 gap-y-16 md:grid-cols-2">
        {category.galleries.map((g, i) => (
          <CoverCard
            key={g.id}
            href={`/portafolio/${category.slug}/${g.slug}`}
            title={g.title}
            meta={`${g.imageCount} ${g.imageCount === 1 ? "foto" : "fotos"}`}
            cover={g.cover}
            priority={i < 2}
            aspect="aspect-[4/3]"
            sizes="(max-width: 768px) 100vw, 50vw"
          />
        ))}
      </div>
    </div>
  );
}
