"use client";

import { DeleteButton } from "@/components/admin/delete-button";
import { deleteGalleryAction } from "@/server/galleries/actions";

export function GalleryDanger({ id, images }: { id: string; images: number }) {
  if (images > 0) {
    return <p className="text-sm text-muted">Para eliminar esta galería, primero elimina o mueve sus {images} foto(s) (selecciónalas arriba).</p>;
  }
  return <DeleteButton label="Eliminar galería" confirmLabel="Sí, eliminar" onDelete={() => deleteGalleryAction(id)} />;
}
