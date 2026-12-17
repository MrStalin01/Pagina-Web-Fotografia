"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type NavItem = { href: string; label: string };

export function SiteHeader({ siteName, categories }: { siteName: string; categories: NavItem[] }) {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  // Cabecera que se oculta al bajar y reaparece al subir.
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 24);
        setHidden(y > 160 && y > last);
        last = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Cierra el menú móvil al cambiar de página y bloquea el scroll mientras está abierto.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const links: NavItem[] = [
    { href: "/portafolio", label: "Portafolio" },
    { href: "/sobre-mi", label: "Sobre mí" },
    { href: "/contacto", label: "Contacto" },
  ];
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <header
        className={`site-header fixed text-ink inset-x-0 top-0 z-40 transition-[transform,background-color,border-color,color] duration-500 ease-[var(--ease-soft)] ${
          hidden && !open ? "-translate-y-full" : "translate-y-0"
        } ${scrolled || open ? "border-b border-line/70 bg-paper/90 backdrop-blur-md" : "border-b border-transparent"}`}
        // Arriba del todo y sobre una foto de portada, la cabecera va en claro (ver globals.css)
        data-top={!scrolled && !open ? "true" : undefined}
      >
        <div className="mx-auto flex h-16 max-w-[1800px] items-center justify-between px-5 md:h-20 md:px-10">
          <Link href="/" className="font-serif text-2xl tracking-tight md:text-[1.7rem]" aria-label={`${siteName}, inicio`}>
            {siteName.replace(/\.$/, "")}
          </Link>

          <nav aria-label="Principal" className="hidden items-center gap-9 md:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className="link-underline text-[0.8rem] uppercase tracking-[0.18em]"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <button
            type="button"
            className="relative -mr-2 flex h-11 w-11 items-center justify-center md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            <span className="sr-only">{open ? "Cerrar menú" : "Abrir menú"}</span>
            <span aria-hidden className={`absolute h-px w-6 transition-transform duration-300 bg-current ${open ? "rotate-45" : "-translate-y-[4px]"}`} />
            <span aria-hidden className={`absolute h-px w-6 transition-transform duration-300 bg-current ${open ? "-rotate-45" : "translate-y-[4px]"}`} />
          </button>
        </div>
      </header>

      {/* Menú móvil a pantalla completa */}
      <div
        id="mobile-menu"
        className={`fixed inset-0 z-30 bg-paper pt-24 transition-opacity duration-500 md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={!open}
        inert={!open}
      >
        <nav aria-label="Menú móvil" className="flex flex-col gap-2 px-6">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="font-serif text-5xl leading-tight tracking-tight">
              {l.label}
            </Link>
          ))}
          {categories.length > 0 && (
            <div className="mt-10 border-t border-line pt-6">
              <p className="eyebrow mb-4">Categorías</p>
              <ul className="flex flex-col gap-3">
                {categories.map((c) => (
                  <li key={c.href}>
                    <Link href={c.href} className="text-lg">
                      {c.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </nav>
      </div>
    </>
  );
}
