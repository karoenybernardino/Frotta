import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, criarMaquina, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("locados e cedidos", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("LOC", ["gestor_geral"]));
  });

  test("contrato com franquia estourada e termo de cessão", async ({ page }) => {
    await entrar(page, codigos.gestor_geral!);
    await criarMaquina(page, "Alugado", "L");
    await criarMaquina(page, "Emprestado", "C");
    await page.goto("/locados");
    await page.getByRole("link", { name: "Sem placa · Marca Alugado" }).click();
    await page.getByLabel("Número do contrato").fill("021/2026");
    await page.getByLabel("Data do contrato").fill("2026-01-02");
    await page.getByLabel("CPF do gestor que assinou").fill("111.111.111-11");
    await page.getByLabel("Número do documento").fill("00.000.000/0001-91");
    await page.getByLabel("Nome do locador").fill("Locadora Fictícia");
    await page.getByLabel("Custo unitário (R$)").fill("9.800,00");
    await page.getByLabel("Franquia de km por mês").fill("100");
    await page.getByRole("button", { name: "Salvar contrato" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Locação 021/2026");

    await page.getByLabel("Hodômetro (km)").fill("150");
    await page.getByRole("button", { name: "Registrar leitura" }).click();
    await expect(aviso(page, "Leitura registrada.")).toBeVisible();
    await expect(page.getByText("150 km, 50 acima")).toBeVisible();
    await semViolacoes(page);

    await page.goto("/locados");
    await expect(page.getByText("Franquia estourada neste mês")).toBeVisible();
    await semViolacoes(page);

    await page.goto("/cedidos");
    await page.getByRole("link", { name: "Sem placa · Marca Emprestado" }).click();
    await page.getByLabel("Número do termo").fill("014/2026");
    await page.getByLabel("Data do termo").fill("2026-01-02");
    await page.getByLabel("Quem cedeu").fill("Órgão Fictício");
    await page.getByLabel("Início da vigência").fill("2026-01-02");
    await page.getByLabel("Fim previsto").fill("2027-12-31");
    await page.getByLabel("CPF do responsável").fill("11111111111");
    await page.getByLabel("Nome do responsável").fill("Pessoa Fictícia");
    await page.getByLabel("Objeto da cessão").fill("Cessão fictícia para o teste.");
    await page.getByRole("button", { name: "Salvar termo" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cessão 014/2026");
    await semViolacoes(page);
  });
});
