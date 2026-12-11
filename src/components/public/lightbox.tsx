"use client";

import { useEffect, useRef } from "react";
import { pickWidth, variantUrl, type PublicImage } from "@/lib/images";
import { Photo } from "./photo";

type Props = {
  images: PublicImage[];
  index: number;
  hasMore: boolean;
  onNeedMore: () => void;
  onChange: (index: number) => void;
  onClose: () => void;
};

/** Visor a pantalla completa: teclado (← → Esc), gestos en móvil y precarga de la siguiente foto. */
export function Lightbox({ images, index, hasMore, onNeedMore, onChange, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const img = images[index];
  const hasPrev = index > 0;
  const hasNext = index < images.length - 1;

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    // Pide más fotos al acercarse al final de lo cargado.
    if (hasMore && index >= images.length - 3) onNeedMore();
    // Precarga la siguiente y la anterior.
    for (const j of [index + 1, index - 1]) {
      const n = images[j];
      if (!n) continue;
      const pre = new window.Image();
      pre.src = variantUrl(n.id, n.version, pickWidth(n.widths, 1600), "webp");
    }
  }, [index, images, hasMore, onNeedMore]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && hasNext) onChange(index + 1);
      if (e.key === "ArrowLeft" && hasPrev) onChange(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, hasNext, hasPrev, onChange]);

  return (
    <dialog
      ref={dialogRef}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-night p-0 text-paper backdrop:bg-night"
      aria-label="Visor de fotografías"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        touch.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0 && hasNext) onChange(index + 1);
          if (dx > 0 && hasPrev) onChange(index - 1);
        } else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) {
          onClose();
        }
      }}
    >
      <div className="relative flex h-full w-full flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between px-4 text-xs tracking-[0.18em] text-paper/70 uppercase md:px-8">
          <span aria-live="polite">
            {index + 1} / {images.length}
            {hasMore ? "+" : ""}
          </span>
          <button type="button" onClick={onClose} className="-mr-2 p-2 hover:text-paper" autoFocus>
            Cerrar
          </button>
        </div>

        <figure className="flex min-h-0 flex-1 flex-col items-center justify-center px-2 pb-2 md:px-20">
          <div key={img.id} className="flex min-h-0 w-full flex-1 items-center justify-center animate-[fade-in_400ms_ease-out]">
            <Photo
              image={img}
              priority
              contain
              sizes="100vw"
            />
          </div>
          {(img.title || img.description) && (
            <figcaption className="max-w-2xl px-4 py-3 text-center text-sm text-paper/75">
              {img.title && <span className="font-serif text-base text-paper">{img.title}</span>}
              {img.title && img.description && <span> — </span>}
              {img.description}
            </figcaption>
          )}
        </figure>

        <button
          type="button"
          onClick={() => hasPrev && onChange(index - 1)}
          disabled={!hasPrev}
          className="absolute inset-y-14 left-0 hidden w-[12%] items-center justify-start pl-6 text-paper/60 hover:text-paper disabled:opacity-0 md:flex"
          aria-label="Foto anterior"
        >
          <span aria-hidden className="text-3xl">←</span>
        </button>
        <button
          type="button"
          onClick={() => hasNext && onChange(index + 1)}
          disabled={!hasNext}
          className="absolute inset-y-14 right-0 hidden w-[12%] items-center justify-end pr-6 text-paper/60 hover:text-paper disabled:opacity-0 md:flex"
          aria-label="Foto siguiente"
        >
          <span aria-hidden className="text-3xl">→</span>
        </button>
      </div>
    </dialog>
  );
}
