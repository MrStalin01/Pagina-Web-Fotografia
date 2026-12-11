"use client";

import Link from "next/link";
import { SortableList } from "@/components/admin/sortable-list";
import { reorderCategoriesAction } from "@/server/categories/actions";

type Item = { id: string; name: string; slug: string; published: boolean; galleries: number };

export function CategoriesSortable({ items }: { items: Item[] }) {
  return (
    <SortableList
      items={items}
      onSave={reorderCategoriesAction}
      className="divide-y divide-line border border-line bg-white/60"
      render={(c, handle) => (
        <div className="flex items-center gap-2 px-2 py-2">
          {handle}
          <Link href={`/admin/categorias/${c.id}`} className="flex flex-1 items-center justify-between gap-4 py-1 hover:underline">
            <span className="font-medium">{c.name}</span>
            <span className="text-xs text-muted">
              {c.galleries} galería(s) · /{c.slug} {!c.published && "· oculta"}
            </span>
          </Link>
        </div>
      )}
    />
  );
}
