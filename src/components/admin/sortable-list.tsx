"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/server/action-result";

type Props<T extends { id: string }> = {
  items: T[];
  onSave: (ids: string[]) => Promise<ActionResult>;
  render: (item: T, handle: ReactNode) => ReactNode;
  layout?: "list" | "grid";
  className?: string;
};

/** Lista reordenable con arrastre (ratón, táctil y teclado). Guarda al soltar; si falla, deshace. */
export function SortableList<T extends { id: string }>({ items: initial, onSave, render, layout = "list", className = "" }: Props<T>) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  // Si cambian los datos del servidor, se respetan
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setItems(initial);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const before = items;
    const next = arrayMove(items, items.findIndex((i) => i.id === active.id), items.findIndex((i) => i.id === over.id));
    setItems(next);
    setError(null);
    start(async () => {
      const r = await onSave(next.map((i) => i.id));
      if (!r.ok) {
        setItems(before);
        setError(r.error);
      }
    });
  };

  return (
    <div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((i) => i.id)} strategy={layout === "grid" ? rectSortingStrategy : verticalListSortingStrategy}>
          <ul className={className}>
            {items.map((item) => (
              <SortableItem key={item.id} id={item.id}>
                {(handle) => render(item, handle)}
              </SortableItem>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <p className="mt-2 h-5 text-xs" aria-live="polite">
        {saving ? <span className="text-muted">Guardando orden…</span> : error ? <span className="text-danger">{error}</span> : null}
      </p>
    </div>
  );
}

function SortableItem({ id, children }: { id: string; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = (
    <button
      type="button"
      {...attributes}
      {...listeners}
      className="flex h-9 w-9 shrink-0 cursor-grab touch-none items-center justify-center text-muted hover:text-ink active:cursor-grabbing"
      aria-label="Arrastrar para reordenar"
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden fill="currentColor">
        <circle cx="4" cy="3" r="1.3" /><circle cx="10" cy="3" r="1.3" />
        <circle cx="4" cy="7" r="1.3" /><circle cx="10" cy="7" r="1.3" />
        <circle cx="4" cy="11" r="1.3" /><circle cx="10" cy="11" r="1.3" />
      </svg>
    </button>
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined, position: "relative" }}
      className={isDragging ? "opacity-80 shadow-lg" : ""}
    >
      {children(handle)}
    </li>
  );
}
