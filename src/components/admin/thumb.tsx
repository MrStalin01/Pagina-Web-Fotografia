/* eslint-disable @next/next/no-img-element -- miniaturas ya optimizadas */
import { pickWidth, variantUrl } from "@/lib/images";

type ThumbImage = { id: string; version: number; widths: number[]; alt: string; blurDataUrl: string | null; status?: string };

/** Miniatura del panel (WebP de 480 px). */
export function Thumb({ image, className = "" }: { image: ThumbImage; className?: string }) {
  if (!image.widths.length) {
    return <div className={`flex items-center justify-center bg-paper-deep text-[11px] text-muted ${className}`}>{image.status === "FAILED" ? "Error" : "Procesando…"}</div>;
  }
  return (
    <img
      src={variantUrl(image.id, image.version, pickWidth(image.widths, 480), "webp")}
      alt={image.alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`object-cover ${className}`}
      style={image.blurDataUrl ? { backgroundImage: `url(${image.blurDataUrl})`, backgroundSize: "cover" } : undefined}
    />
  );
}
