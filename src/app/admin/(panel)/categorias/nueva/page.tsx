import { CategoryForm } from "@/components/admin/category-form";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/server/auth/session";
import { createCategoryAction } from "@/server/categories/actions";

export const instant = false;
export const metadata = { title: "Nueva categoría" };

export default async function NewCategoryPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Nueva categoría" />
      <CategoryForm action={createCategoryAction} submitLabel="Crear categoría" />
    </>
  );
}
