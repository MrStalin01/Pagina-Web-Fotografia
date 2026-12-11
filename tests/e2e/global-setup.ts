import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { E2E_ENV } from "../../playwright.config";
import { resetTestDatabase } from "../support/reset-test-db";

export const E2E_ADMIN = { email: "e2e@fotdrew.test", password: "contraseña-e2e-segura" };

/** Base de datos de pruebas limpia, con las categorías base y un admin de prueba. */
export default async function globalSetup() {
  const env = { ...process.env, ...E2E_ENV };
  rmSync(".storage-e2e", { recursive: true, force: true });
  execSync("npx prisma migrate deploy", { env, stdio: "inherit" });
  await resetTestDatabase(E2E_ENV.DATABASE_URL);
  execSync("npx prisma db seed", { env, stdio: "inherit" });
  execSync("npx tsx scripts/create-admin.ts", {
    env: { ...env, ADMIN_EMAIL: E2E_ADMIN.email, ADMIN_NAME: "E2E", ADMIN_PASSWORD: E2E_ADMIN.password },
    stdio: "inherit",
  });
}
