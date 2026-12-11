"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { PublicImage } from "@/lib/images";
import { Photo } from "./photo";
import { Lightbox } from "./lightbox";

type Props = {
  galleryId: string;
  initialImages: PublicImage[];
  initialCursor: string | null;
  total: number;
  loadMore: (galleryId: string, cursor: string) => Promise<{ images: PublicImage[]; nextCursor: string | null }>;
};

/**
 * Galería en mosaico justificado con carga progresiva: se piden 24 fotos más
 * cuando el visitante se acerca al final, nunca todas a la vez.
 */
export function GalleryGrid({ galleryId, initialImages, initialCursor, total, loadMore }: Props) {
  const [images, setImages] = useState(initialImages);
  const [cursor, setCursor] = useState(initialCursor);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);

  const fetchMore = useCallback(() => {
    if (!cursor || loadingRef.current) return;
    loadingRef.current = true;
    setError(false);
    startTransition(async () => {
      try {
        const page = await loadMore(galleryId, cursor);
        setImages((prev) => {
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...page.images.filter((i) => !seen.has(i.id))];
        });
        setCursor(page.nextCursor);
      } catch {
        setError(true);
      } finally {
        loadingRef.current = false;
      }
    });
  }, [cursor, galleryId, loadMore]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && fetchMore(), { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, fetchMore]);

  // Abre directamente una foto compartida con ?foto=<id>
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("foto");
    if (!id) return;
    const idx = images.findIndex((i) => i.id === id);
    if (idx < 0) return;
    const raf = requestAnimationFrame(() => setOpenIndex(idx));
    return () => cancelAnimationFrame(raf);
    // Solo al montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setUrlPhoto = (id: string | null) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("foto", id);
    else url.searchParams.delete("foto");
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <>
      <div className="justified">
        {images.map((img, i) => (
          <button
            key={img.id}
            type="button"
            className="tile reveal group cursor-zoom-in overflow-hidden"
            style={{ "--ar": (img.width / img.height).toFixed(4) } as React.CSSProperties}
            onClick={() => {
              setOpenIndex(i);
              setUrlPhoto(img.id);
            }}
            aria-label={img.alt ? `Ampliar: ${img.alt}` : `Ampliar fotografía ${i + 1}`}
          >
            <span className="tile-ratio" aria-hidden />
            <span className="absolute inset-0">
              <Photo
                image={img}
                cover
                priority={i < 3}
                sizes="(max-width: 480px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="transition-transform duration-[1200ms] ease-[var(--ease-soft)] group-hover:scale-[1.015]"
              />
            </span>
          </button>
        ))}
      </div>

      <div ref={sentinel} className="flex min-h-16 items-center justify-center py-10" aria-live="polite">
        {pending && <span className="eyebrow">Cargando…</span>}
        {error && (
          <button type="button" onClick={fetchMore} className="eyebrow underline">
            No se pudieron cargar más fotos. Reintentar
          </button>
        )}
        {!cursor && images.length > 0 && total > 24 && <span className="eyebrow">{total} fotografías</span>}
      </div>

      {openIndex !== null && images[openIndex] && (
        <Lightbox
          images={images}
          index={openIndex}
          hasMore={!!cursor}
          onNeedMore={fetchMore}
          onChange={(i) => {
            setOpenIndex(i);
            setUrlPhoto(images[i].id);
          }}
          onClose={() => {
            setOpenIndex(null);
            setUrlPhoto(null);
          }}
        />
      )}
    </>
  );
}
