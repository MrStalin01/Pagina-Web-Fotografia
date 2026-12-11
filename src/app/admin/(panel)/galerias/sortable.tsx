"use client";

import Link from "next/link";
import { SortableList } from "@/components/admin/sortable-list";
import { reorderGalleriesAction } from "@/server/galleries/actions";

type Item = { id: string; title: string; slug: string; published: boolean; images: number };

export function GalleriesSortable({ categoryId, items }: { categoryId: string; items: Item[] }) {
  return (
    <SortableList
      items={items}
      onSave={(ids) => reorderGalleriesAction(categoryId, ids)}
      className="divide-y divide-line border border-line bg-white/60"
      render={(g, handle) => (
        <div className="flex items-center gap-2 px-2 py-2">
          {handle}
          <Link href={`/admin/galerias/${g.id}`} className="flex flex-1 items-center justify-between gap-4 py-1 hover:underline">
            <span className="font-medium">{g.title}</span>
            <span className="text-xs text-muted">{g.images} foto(s){!g.published && " · oculta"}</span>
          </Link>
        </div>
      )}
    />
  );
}
