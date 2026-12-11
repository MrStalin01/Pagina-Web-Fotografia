import { expect, test } from "@playwright/test";

test("las páginas públicas cargan con su título", async ({ page }) => {
  for (const [path, title] of [
    ["/", /Fot\.drew/],
    ["/portafolio", /Portafolio/],
    ["/sobre-mi", /Sobre mí/],
    ["/contacto", /Contacto/],
  ] as const) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(title);
  }
});

test("una galería inexistente devuelve la página 404", async ({ page }) => {
  await page.goto("/portafolio/no-existe");
  await expect(page.getByText("Esta página no existe.")).toBeVisible();
});

test("cabeceras de seguridad presentes", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("el formulario de contacto valida los campos", async ({ page }) => {
  await page.goto("/contacto");
  await page.getByLabel("Email").fill("no-es-un-email");
  await page.getByRole("button", { name: /Enviar mensaje/ }).click();
  await expect(page.getByText("Escribe un email válido")).toBeVisible();
  await expect(page.getByText("Escribe tu nombre")).toBeVisible();
});

test("menú de navegación utilizable en móvil", async ({ page, isMobile }) => {
  test.skip(!isMobile, "solo móvil");
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await page.getByRole("navigation", { name: "Menú móvil" }).getByRole("link", { name: "Contacto" }).click();
  await expect(page).toHaveURL(/\/contacto$/);
});
