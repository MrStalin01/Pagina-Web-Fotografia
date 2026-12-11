import { pickWidth, srcSet, variantUrl, type PublicImage } from "@/lib/images";

type Props = {
  image: Pick<PublicImage, "id" | "version" | "widths" | "width" | "height" | "blurDataUrl" | "alt">;
  /** Atributo `sizes` según el hueco que ocupa la foto en el diseño. */
  sizes: string;
  className?: string;
  /** La foto principal de la página: se carga con prioridad, sin lazy loading. */
  priority?: boolean;
  /** Recorta para cubrir el contenedor (portadas). Por defecto se respeta la proporción. */
  cover?: boolean;
  /** Encaja la foto entera dentro del contenedor (visor). */
  contain?: boolean;
};

/**
 * Fotografía responsive: AVIF y WebP con srcset, dimensiones reales para evitar saltos
 * de maquetación (CLS) y un placeholder borroso mientras carga.
 */
export function Photo({ image, sizes, className = "", priority = false, cover = false, contain = false }: Props) {
  const fallbackWidth = pickWidth(image.widths, 1600);
  const pictureClass = cover ? "block h-full w-full" : contain ? "flex h-full w-full items-center justify-center" : "block";
  const imgClass = cover ? "h-full w-full object-cover" : contain ? "h-auto max-h-full w-auto max-w-full object-contain" : "h-auto w-full";
  return (
    <picture className={pictureClass}>
      <source type="image/avif" srcSet={srcSet(image, "avif")} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(image, "webp")} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element -- derivados ya optimizados en R2/CDN */}
      <img
        src={variantUrl(image.id, image.version, fallbackWidth, "webp")}
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding={priority ? "sync" : "async"}
        draggable={false}
        className={`${imgClass} ${className}`}
        style={
          image.blurDataUrl
            ? { backgroundImage: `url(${image.blurDataUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
            : { backgroundColor: "var(--color-paper-deep)" }
        }
      />
    </picture>
  );
}

/** Hueco honesto cuando todavía no hay fotografía: nunca parece contenido real. */
export function PhotoPlaceholder({ label = "Sin fotografía", className = "" }: { label?: string; className?: string }) {
  return (
    <div
      className={`flex h-full w-full items-center justify-center border border-dashed border-line bg-paper-deep text-center ${className}`}
      role="img"
      aria-label={label}
    >
      <span className="eyebrow">{label}</span>
    </div>
  );
}
