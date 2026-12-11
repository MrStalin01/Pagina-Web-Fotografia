import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { getPublicCategories, getSettings } from "@/server/public/queries";

export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const [settings, categories] = await Promise.all([getSettings(), getPublicCategories()]);
  return (
    <>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-4 focus:py-2">
        Saltar al contenido
      </a>
      <SiteHeader
        siteName={settings.siteName}
        categories={categories.map((c) => ({ href: `/portafolio/${c.slug}`, label: c.name }))}
      />
      <main id="contenido">{children}</main>
      <SiteFooter siteName={settings.siteName} email={settings.contactEmail} socialLinks={settings.socialLinks} />
    </>
  );
}
