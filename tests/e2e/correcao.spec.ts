import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("correção de dado enviado", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("COR", ["gestor_geral"]));
  });

  test("sem mês entregue, não há o que corrigir e a tela explica como chegar lá", async ({ page }) => {
    await entrar(page, codigos.gestor_geral!);
    await page.goto("/fechamento/correcao");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Correção de dado já enviado");
    await expect(page.getByText("Nenhum lançamento enviado ainda.")).toBeVisible();
    await expect(page.getByText("Nenhum requerimento ainda.")).toBeVisible();
    await semViolacoes(page);
    // Um requerimento que não existe não abre.
    const resposta = await page.goto("/fechamento/correcao/00000000-0000-4000-8000-000000000000");
    expect(resposta?.status()).toBe(404);
  });
});
