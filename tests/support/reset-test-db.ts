/**
 * Vacía la base de datos de PRUEBAS antes de las pruebas E2E/integración.
 * Medida de seguridad: se niega a ejecutarse si la base de datos no es local
 * o si su nombre no termina en "_test".
 */
import "dotenv/config";
import { Client } from "pg";

export async function resetTestDatabase(url: string) {
  const u = new URL(url);
  const dbName = u.pathname.replace(/^\//, "");
  if (!["localhost", "127.0.0.1"].includes(u.hostname) || !dbName.endsWith("_test")) {
    throw new Error(`Me niego a vaciar "${dbName}" en ${u.hostname}: solo bases de datos locales *_test.`);
  }
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    if (rows.length) {
      await client.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
    }
  } finally {
    await client.end();
  }
}
