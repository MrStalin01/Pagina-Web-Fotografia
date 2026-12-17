import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { E2E_ADMIN } from "./global-setup";
import { testJpeg } from "./fixtures";

test.describe.configure({ mode: "serial" });

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(E2E_ADMIN.email);
  await page.getByLabel("Contraseña").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
}

test("el panel exige iniciar sesión", async ({ page }) => {
  await page.goto("/admin/galerias");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("rechaza una contraseña incorrecta sin revelar si el email existe", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(E2E_ADMIN.email);
  await page.getByLabel("Contraseña").fill("incorrecta-123456");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Email o contraseña incorrectos.")).toBeVisible();
});

test("no existe registro público de cuentas", async ({ request }) => {
  const res = await request.post("/api/auth/sign-up/email", {
    headers: { Origin: "http://localhost:3100" },
    data: { email: "intruso@example.com", password: "una-contraseña-larga", name: "X" },
  });
  expect(res.ok()).toBe(false);
});

test("las rutas de subida rechazan peticiones sin sesión", async ({ request }) => {
  const res = await request.post("/api/uploads/sign", {
    headers: { Origin: "http://localhost:3100" },
    data: { galleryId: "x", files: [{ name: "a.jpg", type: "image/jpeg", size: 10 }] },
  });
  expect(res.status()).toBe(401);
});

test("flujo completo: crear galería, subir fotos, publicarlas y verlas en la web", async ({ page }) => {
  await login(page);

  // Crear galería
  await page.goto("/admin/galerias/nueva");
  await page.getByLabel("Categoría").selectOption({ label: "Eventos" });
  await page.getByLabel("Título", { exact: true }).fill("Sesión de prueba E2E");
  await expect(page.getByRole("textbox", { name: "Dirección (URL)" })).toHaveValue("sesion-de-prueba-e2e");
  await page.getByRole("button", { name: "Crear galería" }).click();
  await expect(page.getByRole("heading", { name: "Sesión de prueba E2E" })).toBeVisible();

  // Subida múltiple: 3 fotos válidas + 1 archivo que no es una imagen
  const files = [
    { name: "horizontal.jpg", mimeType: "image/jpeg", buffer: await testJpeg(3600, 2400, { r: 90, g: 110, b: 130 }) },
    { name: "vertical.jpg", mimeType: "image/jpeg", buffer: await testJpeg(1600, 2400, { r: 140, g: 120, b: 100 }) },
    { name: "pequena.jpg", mimeType: "image/jpeg", buffer: await testJpeg(700, 500, { r: 100, g: 140, b: 110 }) },
    { name: "falsa.jpg", mimeType: "image/jpeg", buffer: Buffer.from("esto no es una imagen, solo texto con extensión .jpg") },
  ];
  await page.locator('input[type="file"][multiple]').setInputFiles(files);

  const queue = page.locator("ul").filter({ hasText: "horizontal.jpg" });
  await expect(queue.getByText("Lista", { exact: true })).toHaveCount(3, { timeout: 60_000 });
  // El archivo falso se detecta al procesarlo (se comprueba el contenido, no la extensión)
  await expect(queue.getByText("El archivo no es una imagen válida o está dañado.")).toBeVisible();

  // La rejilla muestra 4 fotos (3 listas + 1 con error)
  await page.reload();
  const tiles = page.getByRole("button", { name: /^Editar / });
  await expect(tiles).toHaveCount(4);

  // Eliminar la foto con error
  await page.getByRole("button", { name: "Editar falsa" }).click();
  await page.getByRole("button", { name: "Eliminar foto" }).click();
  await page.getByRole("button", { name: "Sí, eliminar definitivamente" }).click();
  await expect(page.getByRole("button", { name: /^Editar / })).toHaveCount(3);

  // Editar texto alternativo y destacar
  await page.getByRole("button", { name: "Editar horizontal" }).click();
  await page.getByLabel(/Texto alternativo/).fill("Fotografía de prueba horizontal");
  await page.getByLabel(/Destacada/).check();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado." })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();

  // Portada del inicio
  await page.goto("/admin/portada");
  await page.getByRole("button", { name: "Añadir" }).first().click();
  await expect(page.getByText("Portada guardada.")).toBeVisible();

  // Web pública: galería con sus 3 fotos en AVIF/WebP
  await page.goto("/portafolio/eventos/sesion-de-prueba-e2e");
  await expect(page.getByRole("heading", { level: 1, name: "Sesión de prueba E2E" })).toBeVisible();
  const publicTiles = page.locator(".justified .tile");
  await expect(publicTiles).toHaveCount(3);
  await expect(page.locator('.justified source[type="image/avif"]').first()).toHaveAttribute("srcset", /\.avif 480w/);
  // La foto pequeña no se amplía: su mayor versión es de 700 px
  const srcsets = await page.locator('.justified source[type="image/webp"]').evaluateAll((els) => els.map((e) => e.getAttribute("srcset")));
  expect(srcsets.some((s) => s?.includes("/700.webp 700w") && !s.includes("960w"))).toBe(true);

  // Las imágenes se sirven de verdad
  const firstSrc = await page.locator(".justified img").first().getAttribute("src");
  const imgRes = await page.request.get(firstSrc!);
  expect(imgRes.ok()).toBe(true);
  expect(imgRes.headers()["content-type"]).toBe("image/webp");

  // Visor
  await publicTiles.first().click();
  await expect(page.getByRole("dialog", { name: "Visor de fotografías" })).toBeVisible();
  await expect(page).toHaveURL(/\?foto=/);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("2 / 3")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  // Inicio: portada y trabajos seleccionados
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Portada" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Trabajos seleccionados" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Eventos" }).first()).toBeVisible();
});

test("subida múltiple: 12 fotos grandes a la vez quedan todas listas", async ({ page }) => {
  test.setTimeout(300_000);
  await login(page);

  await page.goto("/admin/galerias/nueva");
  await page.getByLabel("Categoría").selectOption({ index: 1 });
  await page.getByLabel("Título", { exact: true }).fill("Tanda grande E2E");
  await page.getByRole("button", { name: "Crear galería" }).click();
  await expect(page.getByRole("heading", { name: "Tanda grande E2E" })).toBeVisible();

  // 12 imágenes de ~24 MP (varios MB cada una), como las de una cámara
  // (se escriben en una carpeta temporal: Playwright no admite más de 50 MB en memoria)
  const dir = await mkdtemp(path.join(tmpdir(), "fotdrew-tanda-"));
  const TANDA = 12;
  const files = await Promise.all(
    Array.from({ length: TANDA }, async (_, i) => {
      const file = path.join(dir, `tanda-${String(i + 1).padStart(2, "0")}.jpg`);
      const portrait = i % 3 === 0;
      await writeFile(file, await testJpeg(portrait ? 4000 : 6000, portrait ? 6000 : 4000, { r: 60 + i * 10, g: 120, b: 160 - i * 5 }));
      return file;
    }),
  );
  // Espera a que la página esté hidratada (en desarrollo se compila al vuelo)
  await page.waitForLoadState("networkidle");
  await page.locator('input[type="file"][multiple]').setInputFiles(files);
  await expect(page.getByText("tanda-01.jpg")).toBeVisible();

  const queue = page.locator("ul").filter({ hasText: "tanda-01.jpg" });
  await expect(queue.getByText("Lista", { exact: true })).toHaveCount(TANDA, { timeout: 280_000 });
  await expect(page.getByText(`${TANDA} de ${TANDA} listas`)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: /^Editar tanda / })).toHaveCount(TANDA);
});

test("el formulario de contacto guarda el mensaje y aparece en el panel", async ({ page }) => {
  await page.goto("/contacto");
  await page.getByLabel("Nombre").fill("Visitante de prueba");
  await page.getByLabel("Email").fill("visitante@example.com");
  await page.getByLabel("Mensaje").fill("Hola, esto es un mensaje de prueba automática.");
  await page.getByRole("button", { name: /Enviar mensaje/ }).click();
  await expect(page.getByText("Mensaje enviado.")).toBeVisible();

  await login(page);
  await page.goto("/admin/mensajes");
  await expect(page.getByText("Hola, esto es un mensaje de prueba automática.")).toBeVisible();
});
