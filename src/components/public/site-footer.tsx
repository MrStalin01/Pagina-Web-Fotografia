import Link from "next/link";
import type { SocialLink } from "@/server/settings/types";

export function SiteFooter({ siteName, email, socialLinks }: { siteName: string; email: string; socialLinks: SocialLink[] }) {
  return (
    <footer className="mt-32 border-t border-line">
      <div className="mx-auto grid max-w-[1800px] gap-10 px-5 py-14 md:grid-cols-3 md:px-10">
        <div>
          <p className="font-serif text-3xl">{siteName}</p>
        </div>
        <nav aria-label="Pie" className="flex flex-col gap-2 text-sm">
          <Link href="/portafolio" className="link-underline w-fit">Portafolio</Link>
          <Link href="/sobre-mi" className="link-underline w-fit">Sobre mí</Link>
          <Link href="/contacto" className="link-underline w-fit">Contacto</Link>
        </nav>
        <div className="flex flex-col gap-2 text-sm md:items-end">
          {email && (
            <a href={`mailto:${email}`} className="link-underline w-fit">
              {email}
            </a>
          )}
          {socialLinks.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="link-underline w-fit">
              {s.label}
            </a>
          ))}
        </div>
      </div>
      <div className="mx-auto flex max-w-[1800px] justify-between px-5 pb-8 text-xs text-muted md:px-10">
        <p>© {siteName}. Todas las fotografías tienen derechos reservados.</p>
      </div>
    </footer>
  );
}
