import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// O servidor de teste sobe com FROTTA_DESIGN=1 (playwright.config.ts).
const semViolacao = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
const botaoConta = (page: Page) => page.getByRole("button", { name: /Marta Alves/ });

for (const tema of ["claro", "escuro"]) {
  test(`casca sem violação do axe no modo ${tema}, no computador e no celular`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("frotta-tema", t), tema);
    await page.goto("/demonstracao");
    await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
    await page.getByText("Frota", { exact: true }).click();
    await botaoConta(page).click();
    await semViolacao(page);

    await page.setViewportSize({ width: 375, height: 800 });
    await page.keyboard.press("Escape");
    await semViolacao(page);
    await page.getByRole("button", { name: "Abrir menu" }).click();
    await semViolacao(page);
  });
}

test("no teclado: submenu abre, conta abre, Esc fecha e o foco volta", async ({ page }) => {
  await page.goto("/demonstracao");
  const menu = page.getByRole("navigation", { name: "Menu principal" });
  await menu.locator("summary", { hasText: "Frota" }).focus();
  await page.keyboard.press("Enter");
  await expect(menu.getByText("Locados")).toBeVisible();

  await botaoConta(page).focus();
  await page.keyboard.press("Enter");
  const sair = page.getByRole("link", { name: "Sair" });
  await expect(sair).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sair).toBeHidden();
  await expect(botaoConta(page)).toBeFocused();
});

test("Tab para fora do menu da conta fecha o menu", async ({ page }) => {
  await page.goto("/demonstracao");
  await botaoConta(page).click();
  await page.getByRole("link", { name: "Sair" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Sair" })).toBeHidden();
});

test("no celular a barra abre por botão, recebe o foco e fecha com Esc, clique fora e ao alargar a janela", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/demonstracao");
  const barra = page.getByRole("complementary", { name: "Barra lateral" });
  const abrir = page.getByRole("button", { name: "Abrir menu" });
  await expect(barra).toBeHidden();

  await abrir.click();
  await expect(barra).toBeVisible();
  await expect(barra.getByRole("link", { name: "FROTTA, início" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(barra).toBeHidden();
  await expect(abrir).toBeFocused();

  await abrir.click();
  await page.mouse.click(360, 400);
  await expect(barra).toBeHidden();

  await abrir.click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(() => barra.evaluate((e) => e.matches(":popover-open"))).toBe(false);
  await expect(barra).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(barra).toBeHidden();
});

test("no computador a barra fica sempre aberta, sem botão de menu e sem rolagem de lado", async ({ page }) => {
  await page.goto("/demonstracao");
  await expect(page.getByRole("complementary", { name: "Barra lateral" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Abrir menu" })).toBeHidden();
  for (const width of [1280, 961, 960, 320]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("Sair leva a uma página que existe", async ({ page }) => {
  await page.goto("/demonstracao");
  await botaoConta(page).click();
  await page.getByRole("link", { name: "Sair" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /pronta para o TCE-CE/ })).toBeVisible();
});
