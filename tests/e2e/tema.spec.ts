import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Junta qualquer aviso de CSP do console; nenhum é aceito.
function vigiarCsp(page: Page) {
  const avisos: string[] = [];
  page.on("console", (m) => {
    if (/content security policy/i.test(m.text())) avisos.push(m.text());
  });
  return avisos;
}

test.use({ colorScheme: "light" });

test("sem escolha gravada abre no escuro já na primeira pintura, mesmo com o aparelho no claro", async ({ page }) => {
  const avisos = vigiarCsp(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-tema", "escuro");
  await page.waitForLoadState("load");
  expect(avisos).toEqual([]);
});

test("com localStorage bloqueado a página abre no escuro, sem quebrar", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new Error("bloqueado");
    };
  });
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-tema", "escuro");
  await expect(page.getByRole("heading", { level: 1, name: /pronta para o TCE-CE/ })).toBeVisible();
  expect(erros).toEqual([]);
});

test("a escolha de tema fica gravada ao recarregar", async ({ page }) => {
  const avisos = vigiarCsp(page);
  await page.goto("/");
  for (const [rotulo, esperado] of [
    ["Claro", "claro"],
    ["Seguir o aparelho", "claro"],
    ["Escuro", "escuro"],
  ] as const) {
    await page.getByLabel(rotulo).check();
    await expect(page.locator("html")).toHaveAttribute("data-tema", esperado);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-tema", esperado);
    await expect(page.getByLabel(rotulo)).toBeChecked();
  }
  expect(avisos).toEqual([]);
});

test("a resposta traz a CSP com nonce", async ({ request }) => {
  const r = await request.get("/");
  expect(r.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
});

for (const tema of ["claro", "escuro"]) {
  test(`axe sem violação no modo ${tema}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("frotta-tema", t), tema);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations).toEqual([]);
  });
}
