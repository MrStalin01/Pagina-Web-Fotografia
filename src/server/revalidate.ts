import "server-only";
import { updateTag } from "next/cache";
import { CONTENT_TAG } from "@/server/public/cache-tags";

/** Tras cualquier cambio en el panel: la web pública se regenera con el contenido nuevo. */
export function refreshPublicSite() {
  updateTag(CONTENT_TAG);
}
