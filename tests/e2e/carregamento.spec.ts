import { expect, test } from "@playwright/test";

test("a troca de tela mostra o carregamento e ele sai sozinho", async ({ page }) => {
  await page.goto("/");
  await page.locator('footer a[href="/blog"]').click();
  const carregando = page.getByRole("status").filter({ hasText: "Carregando" });
  await expect(carregando).toBeVisible();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(carregando).toBeHidden();
});
