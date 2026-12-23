import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("blog, termos e preferências de cookies abrem sem violações de acessibilidade", async ({ page }) => {
  for (const rota of ["/", "/blog", "/blog/prazo-do-sim-todo-mes", "/termos"]) {
    await page.goto(rota);
    // Espera a entrada terminar para o contraste ser medido com o texto opaco.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState === "finished" || !(a.timeline instanceof DocumentTimeline)));
    expect((await new AxeBuilder({ page }).analyze()).violations, rota).toEqual([]);
  }
  await page.getByRole("button", { name: "Preferências de cookies" }).click();
  await expect(page.getByRole("dialog", { name: "Preferências de cookies" })).toBeVisible();
});
