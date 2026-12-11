import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { HeroEditor } from "./hero-editor";

export const instant = false;
export const metadata = { title: "Portada" };

export default async function HeroPage() {
  await requireAdmin();
  const [slides, candidates] = await Promise.all([
    db.heroSlide.findMany({
      orderBy: { position: "asc" },
      select: { image: { select: { id: true, version: true, widths: true, alt: true, blurDataUrl: true, status: true } } },
    }),
    db.image.findMany({
      where: { status: "READY" },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 120,
      select: { id: true, version: true, widths: true, alt: true, blurDataUrl: true, status: true, width: true, height: true },
    }),
  ]);
  return (
    <>
      <PageHeader
        title="Portada"
        description="Elige de 1 a 6 fotos para la portada del inicio. Con varias, pasan con un fundido lento. Funcionan mejor las fotos horizontales. Sin fotos, la portada es solo tipográfica."
      />
      <HeroEditor current={slides.map((s) => s.image)} candidates={candidates} />
    </>
  );
}
