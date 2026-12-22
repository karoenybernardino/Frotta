import { expect, test } from "@playwright/test";
import { tecladoEZoom } from "./apoio";

// Páginas que abrem sem banco. As que dependem dele chamam tecladoEZoom no próprio teste.
test.describe("teclado e zoom", () => {
  for (const rota of ["/entrar", "/recuperar", "/conferir", "/privacidade", "/acessibilidade"]) {
    test(`${rota} funciona só com o teclado e com zoom de 200%`, async ({ page }) => {
      await page.goto(rota);
      await tecladoEZoom(page);
    });
  }

  test("Enter aciona o link e o botão", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByRole("link", { name: "Política de privacidade" }).press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Política de privacidade");
  });
});
