import { connection, NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/server/db";
import { cleanupAbandonedUploads } from "@/server/images/service";
import { purgeRateLimits } from "@/server/security/rate-limit";

/**
 * Limpieza diaria (Vercel Cron): subidas abandonadas, sustituciones caducadas,
 * ventanas de rate limit antiguas y sesiones caducadas.
 */
export async function GET(req: NextRequest) {
  await connection();
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const uploads = await cleanupAbandonedUploads();
  const rateLimits = await purgeRateLimits();
  const sessions = await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  return NextResponse.json({ ...uploads, rateLimits, sessions: sessions.count });
}
