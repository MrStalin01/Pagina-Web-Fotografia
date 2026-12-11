import type { Metadata } from "next";
import { CoverCard } from "@/components/public/category-card";
import { getPublicCategories } from "@/server/public/queries";

export const metadata: Metadata = {
  title: "Portafolio",
  description: "Fotografía de estudio, paisajes, retratos y productos.",
  alternates: { canonical: "/portafolio" },
};

export default async function PortfolioPage() {
  const categories = await getPublicCategories();
  return (
    <div className="mx-auto max-w-[1800px] px-5 pt-32 md:px-10 md:pt-44">
      <header className="mb-16 md:mb-24">
        <p className="eyebrow">Portafolio</p>
        <h1 className="mt-4 font-serif text-display tracking-tight">Trabajos</h1>
      </header>
      {categories.length === 0 ? (
        <p className="text-lg text-ink-soft">Todavía no hay fotografías publicadas.</p>
      ) : (
        <div className="grid gap-x-8 gap-y-16 md:grid-cols-2">
          {categories.map((c, i) => (
            <CoverCard
              key={c.id}
              href={`/portafolio/${c.slug}`}
              title={c.name}
              cover={c.cover}
              priority={i < 2}
              aspect="aspect-[4/3]"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          ))}
        </div>
      )}
    </div>
  );
}
