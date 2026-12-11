import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// O servidor de teste sobe com FROTTA_DESIGN=1 (playwright.config.ts).
for (const tema of ["claro", "escuro"]) {
  test(`componentes sem violação do axe no modo ${tema}, sobre o degradê`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("frotta-tema", t), tema);
    await page.goto("/design");
    await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
    await expect(page.getByRole("button", { name: "Gerar arquivos do SIM" })).toBeVisible();
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations).toEqual([]);
  });
}

test("o foco do teclado fica visível no botão", async ({ page }) => {
  await page.goto("/design");
  await page.getByRole("button", { name: "Salvar" }).focus();
  const contorno = await page.getByRole("button", { name: "Salvar" }).evaluate((b) => getComputedStyle(b).outlineStyle);
  expect(contorno).toBe("solid");
});
