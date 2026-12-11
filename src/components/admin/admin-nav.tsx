"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Resumen" },
  { href: "/admin/galerias", label: "Galerías y fotos" },
  { href: "/admin/categorias", label: "Categorías" },
  { href: "/admin/destacadas", label: "Destacadas" },
  { href: "/admin/portada", label: "Portada" },
  { href: "/admin/textos", label: "Textos" },
  { href: "/admin/contacto", label: "Datos de contacto" },
  { href: "/admin/mensajes", label: "Mensajes" },
  { href: "/admin/cuenta", label: "Cuenta" },
];

export function AdminNav({ unread }: { unread: number }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  return (
    <nav aria-label="Panel" className="flex gap-1 overflow-x-auto px-3 md:flex-col md:overflow-visible md:px-0">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={active(i.href) ? "page" : undefined}
          className="flex shrink-0 items-center justify-between gap-3 px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper"
        >
          {i.label}
          {i.href === "/admin/mensajes" && unread > 0 && (
            <span className="rounded-full bg-danger px-1.5 text-[11px] leading-5 text-white">{unread}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
