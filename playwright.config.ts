import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas de extremo a extremo con una base de datos y un almacenamiento propios
 * (no tocan los datos de desarrollo). Ver tests/e2e/global-setup.ts.
 */
const PORT = 3100;
const BASE = `http://localhost:${PORT}`;

export const E2E_ENV = {
  DATABASE_URL: process.env.DATABASE_URL_TEST ?? "postgresql://fotdrew:fotdrew@localhost:5432/fotdrew_test",
  NEXT_PUBLIC_SITE_URL: BASE,
  BETTER_AUTH_URL: BASE,
  NEXT_PUBLIC_IMAGES_URL: `${BASE}/api/dev-storage/public`,
  STORAGE_DRIVER: "local",
  LOCAL_STORAGE_DIR: ".storage-e2e",
  NEXT_DIST_DIR: ".next-e2e",
};

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: BASE,
    trace: "retain-on-failure",
    // Usa el Chrome instalado si existe (CHROME_PATH); si no, el Chromium de Playwright.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"] } },
    { name: "movil", use: { ...devices["Pixel 7"] }, testMatch: /publico\.spec\.ts/ },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `${BASE}/admin/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { ...process.env, ...E2E_ENV } as Record<string, string>,
  },
});
