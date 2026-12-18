import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("treinamento", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("TRE", ["gestor_geral"]));
  });

  test("o gestor abre uma pergunta e vê os passos", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await entrar(page, codigos.gestor_geral!);
    await page.goto("/treinamento");
    await page.getByText("Como lançar um abastecimento?").click();
    await expect(page.getByText("Abra Combustível e escolha Lançar abastecimento.")).toBeVisible();
    await semViolacoes(page);
  });
});
