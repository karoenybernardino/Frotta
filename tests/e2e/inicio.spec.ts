import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("início, alertas e relatórios", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("INI", ["gestor_geral"]));
  });

  test("o início leva ao fechamento; alertas e relatórios abrem e o CSV baixa", async ({ page }) => {
    await entrar(page, codigos.gestor_geral!);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/está pronto para fechar|fecha com/);
    await expect(page.getByText("Veículos em uso")).toBeVisible();
    await expect(page.getByText("sem dado").first()).toBeVisible();
    await semViolacoes(page);
    await page.getByRole("link", { name: "Abrir fechamento" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Fechamento de");

    await page.goto("/alertas");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Central de alertas");
    await expect(page.getByText("Nenhum alerta aqui")).toBeVisible();
    await semViolacoes(page);

    await page.goto("/relatorios");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Relatório de abastecimento");
    await expect(page.getByText("Nada neste filtro.")).toBeVisible();
    await semViolacoes(page);
    await page.getByLabel("Relatório", { exact: true }).selectOption("sim");
    await page.getByRole("button", { name: "Ver relatório" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arquivos SIM do mês");
    await expect(page.getByRole("row", { name: /994/ })).toContainText("Nada no mês");

    const csv = await page.request.get("/relatorios/baixar?rel=sim&mes=2026-11");
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");
    expect(await csv.text()).toContain("Tabela;Arquivo;Registros;Situação");
    expect((await page.request.get("/relatorios/baixar?mes=lixo")).status()).toBe(400);
  });
});
