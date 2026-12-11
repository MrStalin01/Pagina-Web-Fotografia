"use client";

import { useEffect, useState } from "react";
import type { PublicImage } from "@/lib/images";
import { Photo } from "./photo";

/** Portada a pantalla completa. Con varias fotos, fundido lento entre ellas. */
export function Hero({ images, title, subtitle }: { images: PublicImage[]; title: string; subtitle: string }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (images.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActive((a) => (a + 1) % images.length), 6500);
    return () => clearInterval(t);
  }, [images.length]);

  return (
    <section className="relative h-[100svh] min-h-[520px] w-full overflow-hidden bg-night" aria-label="Portada">
      {images.map((img, i) => (
        <div
          key={img.id}
          className="absolute inset-0 transition-opacity duration-[1200ms] ease-in-out"
          style={{ opacity: i === active ? 1 : 0 }}
          aria-hidden={i !== active}
        >
          {/* Solo la primera foto se carga con prioridad; el resto, en diferido. */}
          <Photo image={img} cover priority={i === 0} sizes="100vw" />
        </div>
      ))}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1800px] px-5 pb-10 text-paper md:px-10 md:pb-16">
        {title && <h1 className="max-w-5xl font-serif text-display tracking-tight">{title}</h1>}
        {subtitle && <p className="mt-4 max-w-xl text-sm tracking-[0.2em] uppercase text-paper/85">{subtitle}</p>}
      </div>
    </section>
  );
}
