import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, prepararCombustivel, semBanco, semViolacoes } from "./apoio";

test.describe("painéis e prefeito", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");

  test("gestor decide o destino, prefeito vê o painel, liga o portal e os relatórios baixam", async ({ browser }) => {
    test.setTimeout(240_000);
    const { banco, entidade, codigos } = await criarEntidade("GES", ["administrador", "gestor_geral", "prefeito"]);
    const { estado } = await prepararCombustivel(browser, {
      codigos, entidade, banco, modelo: "Ambulancia Teste", tanque: "50", km: "1000", fornecedor: "posto", documento: "00.000.000/0001-91",
    });

    // O veículo entrou em 2 de janeiro e nunca abasteceu: é ocioso.
    // shortcut: rodando o CI em janeiro ele ainda não passou dos 30 dias; fixar o relógio se incomodar.
    const gestor = await (await browser.newContext({ storageState: estado })).newPage();
    await gestor.goto("/inicio");
    await expect(gestor.getByText("Preventivas em dia")).toBeVisible();
    await semViolacoes(gestor);
    await gestor.goto("/ociosos");
    await gestor.getByText("Decidir", { exact: true }).click();
    await gestor.getByLabel("Destino").selectOption("leiloar");
    await gestor.getByLabel("Justificativa").fill("Sem uso desde o começo do ano");
    await gestor.getByRole("button", { name: "Registrar decisão" }).click();
    await expect(aviso(gestor, "Decisão registrada")).toBeVisible();
    await semViolacoes(gestor);

    const prefeito = await (await browser.newContext()).newPage();
    await entrar(prefeito, codigos.prefeito!, false);
    await expect(prefeito).toHaveURL(/\/prefeito$/);
    await expect(prefeito.getByText("tabelas prontas")).toBeVisible();
    await prefeito.getByLabel("Motivo").fill("Cumprir a Lei de Acesso");
    await prefeito.getByRole("button", { name: "Ligar o portal" }).click();
    await expect(prefeito.getByRole("button", { name: "Desligar o portal" })).toBeVisible();
    await prefeito.getByText("Histórico", { exact: true }).click();
    await expect(prefeito.getByText("Motivo: Cumprir a Lei de Acesso")).toBeVisible();
    await semViolacoes(prefeito);
    await prefeito.goto("/ociosos");
    await expect(prefeito.getByText("Mandar para leilão")).toBeVisible();
    await expect(prefeito.getByText("Decidir", { exact: true })).toHaveCount(0);

    // Cada relatório em PDF, Excel e CSV; o prefeito só os dele.
    for (const rel of ["custo", "ociosos", "portal"]) {
      for (const [formato, comeco] of [["pdf", "%PDF"], ["xlsx", "PK"], ["csv", ""]]) {
        const r = await prefeito.request.get(`/relatorios/baixar?rel=${rel}&formato=${formato}`);
        expect(r.status(), `${rel}.${formato}`).toBe(200);
        expect((await r.body()).toString("latin1").startsWith(comeco!)).toBe(true);
      }
    }
    expect((await prefeito.request.get("/relatorios/baixar?rel=abast")).status()).toBe(403);
    await prefeito.goto("/relatorios?rel=custo");
    await expect(prefeito.getByRole("heading", { level: 1 })).toHaveText("Custo por veículo");
    await semViolacoes(prefeito);

    for (const rel of ["abast", "sim", "alertas"]) {
      const r = await gestor.request.get(`/relatorios/baixar?rel=${rel}&formato=pdf`);
      expect(r.status(), rel).toBe(200);
    }
  });
});
