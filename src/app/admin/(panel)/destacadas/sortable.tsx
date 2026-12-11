"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SortableList } from "@/components/admin/sortable-list";
import { Thumb } from "@/components/admin/thumb";
import { reorderFeaturedAction, setFeaturedAction } from "@/server/images/actions";

type Item = { id: string; version: number; widths: number[]; alt: string; blurDataUrl: string | null; title: string | null; status: string; galleryTitle: string };

export function FeaturedSortable({ items }: { items: Item[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <SortableList
      items={items}
      onSave={reorderFeaturedAction}
      layout="grid"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      render={(img, handle) => (
        <div className="border border-line bg-white/60">
          <Thumb image={img} className="aspect-square w-full" />
          <div className="flex items-center gap-1 p-1">
            {handle}
            <span className="flex-1 truncate text-xs text-muted">{img.title ?? img.galleryTitle}</span>
            <button
              type="button"
              disabled={pending}
              className="px-2 text-xs underline"
              onClick={() => start(async () => { await setFeaturedAction([img.id], false); router.refresh(); })}
            >
              Quitar
            </button>
          </div>
        </div>
      )}
    />
  );
}
