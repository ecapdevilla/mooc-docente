// @ts-check
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

async function expectNoAxeViolations(page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe("Páginas públicas de MéritoDocente", () => {
  test("la portada carga sin errores de página y sin violaciones axe", async ({ page }) => {
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    const response = await page.goto("/", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /Iniciar sesión/i }).first()).toBeVisible();
    await expectNoAxeViolations(page);
    expect(pageErrors).toEqual([]);
  });

  test("el simulacro diagnóstico público carga y es accesible", async ({ page }) => {
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    const response = await page.goto("/diagnostico-piloto", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: /Diagnóstico inicial de preparación/i })).toBeVisible();
    await expectNoAxeViolations(page);
    expect(pageErrors).toEqual([]);
  });

  test("el modal de inicio de sesión se abre y mantiene accesibilidad", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Iniciar sesión/i }).first().click();
    await expect(page.locator("#loginModal")).toHaveClass(/show/);
    await expect(page.locator("#loginEmail")).toBeVisible();
    await expect(page.locator("#loginPassword")).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
