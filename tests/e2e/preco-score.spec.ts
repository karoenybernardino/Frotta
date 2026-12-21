import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("preço × ANP e score", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");

  test("as telas abrem e os relatórios baixam", async ({ page }) => {
    const { codigos } = await criarEntidade("SCO", ["gestor_geral"]);
    await entrar(page, codigos.gestor_geral!);

    await page.goto("/abastecimentos/preco-anp");
    await expect(page.getByText("Nenhum abastecimento nos últimos 90 dias.")).toBeVisible();
    await semViolacoes(page);
    await page.goto("/condutores/score");
    await expect(page.getByRole("heading", { name: "Como a nota é feita" })).toBeVisible();
    await semViolacoes(page);

    for (const rel of ["precos", "score"]) {
      for (const formato of ["pdf", "xlsx", "csv"]) {
        const r = await page.request.get(`/relatorios/baixar?rel=${rel}&formato=${formato}`);
        expect(r.status(), `${rel}.${formato}`).toBe(200);
      }
    }
  });
});
