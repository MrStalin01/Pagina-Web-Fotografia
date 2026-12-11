import type { ActionResult } from "@/server/action-result";

export function ResultMessage({ result }: { result: ActionResult | null | undefined }) {
  if (!result) return null;
  return (
    <p role="status" className={`text-sm ${result.ok ? "text-ok" : "text-danger"}`}>
      {result.ok ? (result.message ?? "Guardado.") : result.error}
    </p>
  );
}
