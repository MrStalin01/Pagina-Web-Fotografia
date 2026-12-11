import { PageHeader, Panel } from "@/components/admin/page-header";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { socialLinksSchema } from "@/server/settings/types";
import { ContactSettingsForm } from "./form";

export const instant = false;
export const metadata = { title: "Datos de contacto" };

export default async function ContactSettingsPage() {
  await requireAdmin();
  const s = (await db.siteSettings.findUnique({ where: { id: 1 } })) ?? (await db.siteSettings.create({ data: { id: 1 } }));
  return (
    <>
      <PageHeader title="Datos de contacto" description="Aparecen en la página Contacto y en el pie de la web. Deja vacío lo que no quieras mostrar." />
      <Panel>
        <ContactSettingsForm
          initial={{ contactIntro: s.contactIntro, contactEmail: s.contactEmail, contactPhone: s.contactPhone, location: s.location, socialLinks: socialLinksSchema.parse(s.socialLinks) }}
        />
      </Panel>
    </>
  );
}
