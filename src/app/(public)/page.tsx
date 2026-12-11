import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife, cacheTag } from "next/cache";
import { JsonLd } from "@/components/public/json-ld";
import { CONTENT_TAG } from "@/server/public/cache-tags";
import { ogImageFor } from "@/server/public/og";
import { CoverCard } from "@/components/public/category-card";
import { Hero } from "@/components/public/hero";
import { Photo } from "@/components/public/photo";
import { getHomeData, getPublicCategories, getSettings } from "@/server/public/queries";

export async function generateMetadata(): Promise<Metadata> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const [s, home] = await Promise.all([getSettings(), getHomeData()]);
  const title = s.seoTitle || `${s.siteName} — Fotografía`;
  const description = s.seoDescription || s.tagline || undefined;
  const cover = home.hero[0] ?? home.featured[0];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: { title, description, type: "website", url: "/", siteName: s.siteName, locale: "es_ES", ...(cover ? { images: [ogImageFor(cover)] } : {}) },
    twitter: { card: "summary_large_image" },
  };
}

export default async function HomePage() {
  const [settings, home, categories] = await Promise.all([getSettings(), getHomeData(), getPublicCategories()]);
  const heroImages = home.hero.length ? home.hero : home.featured.slice(0, 1);
  const heroTitle = settings.heroTitle || settings.siteName;
  const heroSubtitle = settings.heroSubtitle || settings.tagline;
  const isEmpty = categories.length === 0;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: settings.siteName,
          url: siteUrl,
          inLanguage: "es",
          publisher: {
            "@type": "Person",
            name: settings.siteName,
            jobTitle: "Fotógrafo",
            ...(settings.socialLinks.length ? { sameAs: settings.socialLinks.map((l) => l.url) } : {}),
          },
        }}
      />
      {heroImages.length > 0 ? (
        <Hero images={heroImages} title={heroTitle} subtitle={heroSubtitle} />
      ) : (
        // Portada tipográfica mientras no haya fotos de portada
        <section className="mx-auto flex min-h-[78svh] max-w-[1800px] flex-col justify-end px-5 pb-16 pt-32 md:px-10">
          <h1 className="font-serif text-display tracking-tight">{heroTitle}</h1>
          {heroSubtitle && <p className="eyebrow mt-6">{heroSubtitle}</p>}
        </section>
      )}

      {(settings.introTitle || settings.introText) && (
        <section className="mx-auto grid max-w-[1800px] gap-8 px-5 py-24 md:grid-cols-12 md:px-10 md:py-36">
          {settings.introTitle && (
            <h2 className="font-serif text-title tracking-tight md:col-span-5">{settings.introTitle}</h2>
          )}
          {settings.introText && (
            <div className="max-w-xl space-y-5 text-lg leading-relaxed text-ink-soft md:col-span-6 md:col-start-7">
              {settings.introText.split(/\n{2,}/).map((p, i) => (
                <p key={i} className="whitespace-pre-line">{p}</p>
              ))}
              <Link href="/sobre-mi" className="link-underline inline-block pt-2 text-sm uppercase tracking-[0.18em] text-ink">
                Sobre mí
              </Link>
            </div>
          )}
        </section>
      )}

      {isEmpty ? (
        <section className="mx-auto max-w-[1800px] px-5 py-24 md:px-10">
          <p className="eyebrow">Portafolio</p>
          <p className="mt-4 max-w-lg text-lg text-ink-soft">Todavía no hay fotografías publicadas.</p>
        </section>
      ) : (
        <section className="mx-auto max-w-[1800px] px-5 py-16 md:px-10" aria-labelledby="h-categorias">
          <div className="mb-10 flex items-end justify-between">
            <h2 id="h-categorias" className="eyebrow">Portafolio</h2>
            <Link href="/portafolio" className="link-underline text-xs uppercase tracking-[0.18em]">
              Ver todo
            </Link>
          </div>
          <div className="grid gap-x-6 gap-y-14 sm:grid-cols-2 xl:grid-cols-4">
            {categories.map((c, i) => (
              <CoverCard
                key={c.id}
                href={`/portafolio/${c.slug}`}
                title={c.name}
                cover={c.cover}
                priority={heroImages.length === 0 && i < 2}
                sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
              />
            ))}
          </div>
        </section>
      )}

      {home.featured.length > 0 && (
        <section className="mx-auto max-w-[1800px] px-5 py-24 md:px-10 md:py-32" aria-labelledby="h-seleccion">
          <h2 id="h-seleccion" className="mb-12 font-serif text-title tracking-tight">
            Trabajos seleccionados
          </h2>
          <div className="columns-1 gap-6 sm:columns-2 xl:columns-3 [&>*]:mb-6">
            {home.featured.map((img) => (
              <Link key={img.id} href={img.href} className="group reveal block break-inside-avoid">
                <div className="overflow-hidden">
                  <Photo
                    image={img}
                    sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                    className="transition-transform duration-[1400ms] ease-[var(--ease-soft)] group-hover:scale-[1.02]"
                  />
                </div>
                <p className="mt-3 flex justify-between gap-4 text-xs uppercase tracking-[0.16em] text-muted">
                  <span>{img.title ?? img.galleryTitle}</span>
                  <span>{img.categoryName}</span>
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-[1800px] px-5 py-24 md:px-10">
        <div className="border-t border-line pt-16">
          <p className="eyebrow">Contacto</p>
          <Link href="/contacto" className="group mt-6 inline-block font-serif text-title tracking-tight">
            ¿Hablamos de tu proyecto?{" "}
            <span aria-hidden className="inline-block transition-transform duration-500 group-hover:translate-x-2">→</span>
          </Link>
        </div>
      </section>
    </>
  );
}
