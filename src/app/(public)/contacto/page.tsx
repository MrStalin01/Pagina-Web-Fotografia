import { cacheLife, cacheTag } from "next/cache";
import { CONTENT_TAG } from "@/server/public/cache-tags";
import type { Metadata } from "next";
import { ContactForm } from "@/components/public/contact-form";
import { getSettings } from "@/server/public/queries";
import { sendContactMessage } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const s = await getSettings();
  return {
    title: "Contacto",
    description: s.contactIntro.slice(0, 160) || `Contacta con ${s.siteName} para sesiones y encargos fotográficos.`,
    alternates: { canonical: "/contacto" },
  };
}

export default async function ContactPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto grid max-w-[1800px] gap-16 px-5 pt-32 md:grid-cols-12 md:px-10 md:pt-44">
      <header className="md:col-span-5">
        <p className="eyebrow">Contacto</p>
        <h1 className="mt-4 font-serif text-display tracking-tight">Escríbeme</h1>
        {s.contactIntro && <p className="mt-8 max-w-md text-lg leading-relaxed text-ink-soft whitespace-pre-line">{s.contactIntro}</p>}
        <dl className="mt-12 space-y-6 text-base">
          {s.contactEmail && (
            <div>
              <dt className="eyebrow">Email</dt>
              <dd className="mt-1"><a className="link-underline" href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a></dd>
            </div>
          )}
          {s.contactPhone && (
            <div>
              <dt className="eyebrow">Teléfono</dt>
              <dd className="mt-1"><a className="link-underline" href={`tel:${s.contactPhone.replace(/[^\d+]/g, "")}`}>{s.contactPhone}</a></dd>
            </div>
          )}
          {s.location && (
            <div>
              <dt className="eyebrow">Ubicación</dt>
              <dd className="mt-1">{s.location}</dd>
            </div>
          )}
          {s.socialLinks.length > 0 && (
            <div>
              <dt className="eyebrow">Redes</dt>
              <dd className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
                {s.socialLinks.map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="link-underline">{l.label}</a>
                ))}
              </dd>
            </div>
          )}
        </dl>
      </header>
      <section className="md:col-span-6 md:col-start-7 md:pt-24" aria-label="Formulario de contacto">
        <ContactForm action={sendContactMessage} />
      </section>
    </div>
  );
}
