import "server-only";
import { db } from "@/server/db";

export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSeconds: number };

/**
 * Rate limiting de ventana fija guardado en PostgreSQL (sin servicios extra).
 * La operación es atómica: un único INSERT … ON CONFLICT por petición.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const rows = await db.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO app_rate_limit (key, count, "windowStart")
    VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN app_rate_limit."windowStart" < now() - make_interval(secs => ${windowSeconds})
                   THEN 1 ELSE app_rate_limit.count + 1 END,
      "windowStart" = CASE WHEN app_rate_limit."windowStart" < now() - make_interval(secs => ${windowSeconds})
                   THEN now() ELSE app_rate_limit."windowStart" END
    RETURNING count, "windowStart"`;
  const { count, windowStart } = rows[0];
  const elapsed = (Date.now() - new Date(windowStart).getTime()) / 1000;
  return {
    ok: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: Math.max(1, Math.ceil(windowSeconds - elapsed)),
  };
}

/** Limpieza de ventanas caducadas (la llama el cron diario). */
export async function purgeRateLimits(olderThanSeconds = 86_400) {
  return db.$executeRaw`DELETE FROM app_rate_limit WHERE "windowStart" < now() - make_interval(secs => ${olderThanSeconds})`;
}
