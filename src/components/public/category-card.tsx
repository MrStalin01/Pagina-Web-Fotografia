import Link from "next/link";
import type { PublicImage } from "@/lib/images";
import { Photo, PhotoPlaceholder } from "./photo";

type Props = {
  href: string;
  title: string;
  meta?: string;
  cover: PublicImage | null;
  sizes: string;
  aspect?: string;
  priority?: boolean;
};

export function CoverCard({ href, title, meta, cover, sizes, aspect = "aspect-[4/5]", priority }: Props) {
  return (
    <Link href={href} className="group reveal block">
      <div className={`${aspect} overflow-hidden bg-paper-deep`}>
        {cover ? (
          <Photo
            image={cover}
            cover
            sizes={sizes}
            priority={priority}
            className="transition-transform duration-[1400ms] ease-[var(--ease-soft)] group-hover:scale-[1.03]"
          />
        ) : (
          <PhotoPlaceholder />
        )}
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h3 className="font-serif text-2xl tracking-tight md:text-3xl">{title}</h3>
        {meta && <span className="eyebrow shrink-0">{meta}</span>}
      </div>
    </Link>
  );
}
