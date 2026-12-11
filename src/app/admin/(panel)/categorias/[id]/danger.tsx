"use client";

import { DeleteButton } from "@/components/admin/delete-button";
import { deleteCategoryAction } from "@/server/categories/actions";

export function CategoryDanger({ id, galleries }: { id: string; galleries: number }) {
  if (galleries > 0) {
    return <p className="text-sm text-muted">Para eliminar esta categoría, primero elimina o mueve sus {galleries} galería(s).</p>;
  }
  return <DeleteButton label="Eliminar categoría" confirmLabel="Sí, eliminar" onDelete={() => deleteCategoryAction(id)} />;
}
