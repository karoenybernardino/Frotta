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

test("a caixa de marcar e a lista funcionam pelo teclado", async ({ page }) => {
  await page.goto("/design");
  const caixa = page.getByRole("checkbox", { name: "João Sousa" });
  await caixa.focus();
  await page.keyboard.press("Space");
  await expect(caixa).toBeChecked();
  expect((await caixa.boundingBox())!.width).toBeGreaterThanOrEqual(20);

  const lista = page.getByRole("combobox", { name: "Documento" });
  await lista.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(lista).toHaveValue("1");
});
