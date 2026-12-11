import { PageHeader, Panel } from "@/components/admin/page-header";
import { CoverPicker } from "@/components/admin/cover-picker";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { setAboutImageAction } from "@/server/settings/actions";
import { aboutFactsSchema } from "@/server/settings/types";
import { AboutFactsEditor, TextsForm } from "./forms";

export const instant = false;
export const metadata = { title: "Textos" };

export default async function TextsPage() {
  await requireAdmin();
  const s = (await db.siteSettings.findUnique({ where: { id: 1 } })) ?? (await db.siteSettings.create({ data: { id: 1 } }));
  const candidates = await db.image.findMany({
    where: { status: "READY" },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    take: 48,
    select: { id: true, version: true, widths: true, alt: true, blurDataUrl: true },
  });
  return (
    <>
      <PageHeader title="Textos de la web" description="Todo lo que se escribe aquí aparece tal cual en la web. Deja un campo vacío para ocultar ese bloque." />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel>
          <TextsForm initial={s} />
        </Panel>
        <div className="space-y-6">
          <Panel title="Foto de «Sobre mí» (opcional)">
            <CoverPicker
              current={s.aboutImageId}
              candidates={candidates}
              onPick={setAboutImageAction}
              emptyText="Sube una foto (por ejemplo, a una galería oculta) para poder elegirla aquí."
            />
          </Panel>
          <Panel title="Datos profesionales">
            <AboutFactsEditor initial={aboutFactsSchema.parse(s.aboutFacts)} />
          </Panel>
        </div>
      </div>
    </>
  );
}
