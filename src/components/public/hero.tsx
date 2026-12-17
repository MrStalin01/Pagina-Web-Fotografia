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
    <section data-hero-photo className="relative h-[100svh] min-h-[520px] w-full overflow-hidden bg-night" aria-label="Portada">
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
      {/* Velos suaves arriba (cabecera) y abajo (título) para que el texto se lea sobre cualquier foto */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-night/45 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-night/70 via-night/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1800px] px-5 pb-10 md:px-10 md:pb-16">
        {title && (
          <h1 className="max-w-3xl font-serif text-[clamp(2rem,4vw,3.4rem)] leading-[1.05] tracking-tight text-paper [text-shadow:0_2px_18px_rgb(15_35_40/0.45)]">
            {title}
          </h1>
        )}
        <span aria-hidden className="mt-4 block h-0.5 w-14 bg-gradient-to-r from-accent-soft to-orchid" />
        {subtitle && (
          <p className="mt-4 max-w-xl text-xs tracking-[0.22em] uppercase text-lavender md:text-sm [text-shadow:0_1px_10px_rgb(15_35_40/0.5)]">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
