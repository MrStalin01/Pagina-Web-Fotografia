import { cacheLife, cacheTag } from "next/cache";
import { CONTENT_TAG } from "@/server/public/cache-tags";
import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/public/photo";
import { JsonLd } from "@/components/public/json-ld";
import { ogImageFor } from "@/server/public/og";
import { getSettings } from "@/server/public/queries";

export async function generateMetadata(): Promise<Metadata> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const s = await getSettings();
  return {
    title: s.aboutTitle || "Sobre mí",
    description: s.aboutText.replace(/\s+/g, " ").slice(0, 160) || `Conoce a ${s.siteName}, fotógrafo.`,
    alternates: { canonical: "/sobre-mi" },
    ...(s.aboutImage ? { openGraph: { images: [ogImageFor(s.aboutImage)] } } : {}),
  };
}

export default async function AboutPage() {
  const s = await getSettings();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const paragraphs = s.aboutText.split(/\n{2,}/).filter(Boolean);

  return (
    <div className="mx-auto max-w-[1800px] px-5 pt-32 md:px-10 md:pt-44">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          mainEntity: {
            "@type": "Person",
            name: s.siteName,
            jobTitle: "Fotógrafo",
            url: siteUrl,
            ...(s.socialLinks.length ? { sameAs: s.socialLinks.map((l) => l.url) } : {}),
          },
        }}
      />
      <div className="grid gap-14 md:grid-cols-12">
        <div className="md:col-span-5">
          {s.aboutImage ? (
            <div className="md:sticky md:top-28">
              <Photo image={s.aboutImage} priority sizes="(max-width: 768px) 100vw, 40vw" />
            </div>
          ) : null}
        </div>
        <div className={s.aboutImage ? "md:col-span-6 md:col-start-7" : "md:col-span-8"}>
          <p className="eyebrow">Sobre mí</p>
          <h1 className="mt-4 font-serif text-title tracking-tight">{s.aboutTitle || "Sobre mí"}</h1>
          {paragraphs.length > 0 ? (
            <div className="mt-10 max-w-2xl space-y-6 text-lg leading-relaxed text-ink-soft">
              {paragraphs.map((p, i) => (
                <p key={i} className="whitespace-pre-line">{p}</p>
              ))}
            </div>
          ) : (
            <p className="mt-10 text-lg text-muted">Esta sección todavía no tiene contenido.</p>
          )}
          {s.aboutFacts.length > 0 && (
            <dl className="mt-14 grid max-w-2xl gap-x-10 gap-y-6 border-t border-line pt-10 sm:grid-cols-2">
              {s.aboutFacts.map((f) => (
                <div key={f.label}>
                  <dt className="eyebrow">{f.label}</dt>
                  <dd className="mt-1 text-base">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <Link href="/contacto" className="link-underline mt-14 inline-block text-sm uppercase tracking-[0.18em]">
            Contacto →
          </Link>
        </div>
      </div>
    </div>
  );
}
