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
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import type { ActionResult } from "@/server/action-result";
import { deleteImagesAction, moveImagesAction, reorderImagesAction, setFeaturedAction } from "@/server/images/actions";
import { setGalleryCoverAction } from "@/server/galleries/actions";
import { ImageEditor, type EditableImage } from "./image-editor";
import { Thumb } from "./thumb";

type Props = {
  galleryId: string;
  coverImageId: string | null;
  images: EditableImage[];
  galleries: { id: string; label: string }[];
  maxBytes: number;
};

/**
 * Rejilla de fotos de una galería: arrastrar para ordenar, selección múltiple
 * (destacar, mover, eliminar) y edición individual en un panel lateral.
 */
export function ImageManager({ galleryId, coverImageId, images: initial, galleries, maxBytes }: Props) {
  const router = useRouter();
  const [images, setImages] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setImages(initial);
  }
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<ActionResult | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moveTarget, setMoveTarget] = useState("");
  const [pending, start] = useTransition();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const run = (fn: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setMessage(r);
      if (r.ok) {
        after?.();
        router.refresh();
      }
    });

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const before = images;
    const next = arrayMove(images, images.findIndex((i) => i.id === active.id), images.findIndex((i) => i.id === over.id));
    setImages(next);
    start(async () => {
      const r = await reorderImagesAction(galleryId, next.map((i) => i.id));
      if (!r.ok) {
        setImages(before);
        setMessage(r);
      }
    });
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const ids = [...selected];
  const editingImage = images.find((i) => i.id === editing) ?? null;

  if (!images.length) {
    return <p className="border border-dashed border-line p-6 text-center text-sm text-muted">Esta galería todavía no tiene fotos. Súbelas arriba.</p>;
  }

  return (
    <div>
      <div className="sticky top-[57px] z-10 -mx-4 mb-4 flex min-h-12 flex-wrap items-center gap-2 border-b border-line bg-paper-soft/95 px-4 py-2 backdrop-blur md:top-0 md:-mx-10 md:px-10">
        {selected.size === 0 ? (
          <span className="text-sm text-muted">
            {images.length} foto(s). Arrastra para ordenar · pulsa una foto para editarla · marca varias para acciones en bloque.
          </span>
        ) : (
          <>
            <span className="mr-2 text-sm font-medium">{selected.size} seleccionada(s)</span>
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => setFeaturedAction(ids, true))}>Destacar</Button>
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => setFeaturedAction(ids, false))}>Quitar de destacadas</Button>
            {galleries.length > 0 && (
              <span className="flex items-center gap-1">
                <Select value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)} className="!mt-0 !py-1.5 text-[13px]" aria-label="Mover a galería">
                  <option value="">Mover a…</option>
                  {galleries.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
                </Select>
                <Button size="sm" variant="secondary" disabled={!moveTarget || pending} onClick={() => run(() => moveImagesAction(ids, moveTarget), () => setSelected(new Set()))}>Mover</Button>
              </span>
            )}
            {confirmDelete ? (
              <>
                <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => deleteImagesAction(ids), () => { setSelected(new Set()); setConfirmDelete(false); })}>
                  Confirmar: eliminar {selected.size}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancelar</Button>
              </>
            ) : (
              <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>Eliminar</Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Deseleccionar</Button>
          </>
        )}
        <span className="ml-auto text-xs" aria-live="polite">
          {pending ? <span className="text-muted">Guardando…</span> : message ? <span className={message.ok ? "text-ok" : "text-danger"}>{message.ok ? (message.message ?? "Hecho") : message.error}</span> : null}
        </span>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={images.map((i) => i.id)} strategy={rectSortingStrategy}>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8">
            {images.map((img) => (
              <SortableTile
                key={img.id}
                image={img}
                isCover={coverImageId === img.id}
                selected={selected.has(img.id)}
                onToggle={() => toggle(img.id)}
                onOpen={() => setEditing(img.id)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      {editingImage && (
        <ImageEditor
          image={editingImage}
          isCover={coverImageId === editingImage.id}
          maxBytes={maxBytes}
          onSetCover={() => run(() => setGalleryCoverAction(galleryId, coverImageId === editingImage.id ? null : editingImage.id))}
          onClose={() => setEditing(null)}
          onChanged={() => router.refresh()}
        />
      )}
    </div>
  );
}

function SortableTile({
  image,
  isCover,
  selected,
  onToggle,
  onOpen,
}: {
  image: EditableImage;
  isCover: boolean;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: image.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
      className={`group relative aspect-square bg-paper-deep ${isDragging ? "opacity-70 shadow-xl" : ""} ${selected ? "outline outline-2 outline-offset-2 outline-ink" : ""}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        onClick={onOpen}
        className="block h-full w-full touch-manipulation"
        aria-label={`Editar ${image.title || image.alt || image.originalFilename}`}
      >
        <Thumb image={image} className="h-full w-full" />
      </button>
      <label className="absolute left-1 top-1 flex h-7 w-7 items-center justify-center bg-white/85 opacity-100 md:opacity-0 md:group-hover:opacity-100 has-[:checked]:opacity-100">
        <input type="checkbox" checked={selected} onChange={onToggle} className="h-4 w-4 accent-ink" aria-label="Seleccionar" />
      </label>
      <div className="pointer-events-none absolute bottom-1 left-1 flex gap-1">
        {image.featured && <span className="bg-ink px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-paper">Destacada</span>}
        {isCover && <span className="bg-white px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-ink">Portada</span>}
        {image.status !== "READY" && (
          <span className={`px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${image.status === "FAILED" ? "bg-danger text-white" : "bg-white text-ink"}`}>
            {image.status === "FAILED" ? "Error" : "Procesando"}
          </span>
        )}
        {!image.alt && image.status === "READY" && <span className="bg-white/90 px-1.5 py-0.5 text-[10px] text-danger">Sin alt</span>}
      </div>
    </li>
  );
}
