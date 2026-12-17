import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

/** Errores de conexión pasajeros (Neon despertando, conexión inactiva cortada…): se puede reintentar. */
const TRANSIENT = /Connection terminated|ECONNRESET|ETIMEDOUT|EPIPE|socket disconnected|Authentication timed out|timeout exceeded when trying to connect|Connection terminated due to connection timeout|terminating connection/i;

export function isTransientDbError(err: unknown) {
  const e = err as { message?: string; code?: string; cause?: { message?: string } } | undefined;
  return Boolean(e && (TRANSIENT.test(e.message ?? "") || TRANSIENT.test(e.cause?.message ?? "") || e.code === "08P01" || e.code === "57P01"));
}

/**
 * Cliente Prisma único. El pool de conexiones es pequeño y cierra pronto las conexiones
 * inactivas: en Vercel la función se congela entre peticiones y Neon se duerme, así que
 * una conexión guardada mucho tiempo suele estar ya muerta cuando se reutiliza.
 */
function createClient() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
  });
  // Una conexión rota en reposo no debe tumbar el proceso
  pool.on("error", (err) => console.warn("[db] conexión inactiva cerrada:", err.message));
  // En Vercel, cierra las conexiones inactivas antes de que la función se suspenda
  if (process.env.VERCEL) attachDatabasePool(pool);

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter, log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] }).$extends({
    query: {
      // Reintenta (hasta 2 veces) las consultas que fallan por un corte de conexión
      async $allOperations({ args, query }) {
        for (let attempt = 1; ; attempt++) {
          try {
            return await query(args);
          } catch (err) {
            if (attempt >= 3 || !isTransientDbError(err)) throw err;
            await new Promise((r) => setTimeout(r, 250 * attempt));
          }
        }
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
