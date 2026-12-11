import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";

export const instant = false;

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel Fot.drew" },
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="p-10 text-sm text-muted">Cargando…</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const unread = await db.contactMessage.count({ where: { status: "NEW" } });
  return (
    <div className="min-h-dvh bg-paper-soft md:grid md:grid-cols-[230px_1fr]">
      <aside className="sticky top-0 z-20 border-b border-line bg-paper md:h-dvh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-6 py-4 md:block md:py-8">
          <Link href="/admin" className="font-serif text-2xl">Fot.drew</Link>
          <p className="hidden text-xs text-muted md:mt-1 md:block">{session.user.email}</p>
          <Link href="/" target="_blank" className="text-xs text-muted underline md:mt-3 md:inline-block">
            Ver la web ↗
          </Link>
        </div>
        <div className="pb-3 md:pb-0">
          <AdminNav unread={unread} />
        </div>
      </aside>
      <div className="min-w-0 px-4 py-6 md:px-10 md:py-10">{children}</div>
    </div>
  );
}
