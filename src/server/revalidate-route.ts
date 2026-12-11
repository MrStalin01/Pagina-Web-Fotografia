import "server-only";
import { revalidateTag } from "next/cache";
import { CONTENT_TAG } from "@/server/public/cache-tags";

/** Desde rutas API (no Server Actions): stale-while-revalidate sobre la web pública. */
export function refreshPublicSiteFromRoute() {
  revalidateTag(CONTENT_TAG, "max");
}
