import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, prepararCombustivel, semBanco, semViolacoes } from "./apoio";

const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date());
const ano = Number(hoje.slice(0, 4));

test.describe("fechamento do mês", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  // O veículo do teste entra em 02/01: em janeiro o mês ainda não terminou e não dá para fechá-lo.
  test.skip(hoje.slice(5, 7) === "01", "janeiro só fecha depois do último dia");
  let veiculo: string;
  let estado: Awaited<ReturnType<typeof prepararCombustivel>>["estado"];

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180_000);
    const { banco, entidade, codigos } = await criarEntidade("FEC", ["administrador", "gestor_geral"]);
    ({ veiculo, estado } = await prepararCombustivel(browser, {
      codigos, entidade, banco, modelo: "Ambulancia Teste", tanque: "50", km: "1000", fornecedor: "posto", documento: "00.000.000/0001-91",
    }));
  });

  test("fecha, trava o mês, reabre, fecha de novo e registra a entrega só pela tela", async ({ browser }) => {
    test.setTimeout(150_000);
    const page = await (await browser.newContext({ storageState: estado })).newPage();
    // O veículo do teste não tem RENAVAM: não vai ao SIM, e o mês fecha vazio.
    await page.goto(`/fechamento?mes=${ano}-01`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Fechamento de janeiro de ${ano}`);
    await expect(page.getByText("Tudo conferido")).toBeVisible();
    await expect(page.getByText("Nada no mês")).toHaveCount(7);
    await semViolacoes(page);

    await page.getByRole("button", { name: "Fechar o mês" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Mês fechado." })).toBeVisible();
    await expect(page.getByText(/Fechado em /)).toBeVisible();
    await expect(page.getByRole("button", { name: "Gerar arquivos do SIM" })).toBeDisabled();
    await expect(page.getByText("Nada a enviar neste mês.")).toBeVisible();

    // O mês fechado recusa lançamento novo.
    const lancar = async () => {
      await page.goto(`/abastecimentos/novo?veiculo=${veiculo}`);
      await page.getByLabel("Data", { exact: true }).fill(`${ano}-01-20`);
      await page.getByLabel("Hodômetro no painel (km)").fill("1100");
      await page.getByLabel("Litros", { exact: true }).fill("40,5");
      await page.getByLabel("Preço por litro (R$)").fill("6,59");
      await page.getByLabel("Servidor que abasteceu").fill("Servidor Fictício");
      await page.getByLabel("CPF do servidor").fill("529.982.247-25");
      await page.getByRole("button", { name: "Salvar abastecimento" }).click();
    };
    await lancar();
    await expect(page.getByRole("alert").filter({ hasText: `O mês 01/${ano} está fechado` })).toBeVisible();

    // Relatório de conferência no timbrado.
    await page.goto(`/fechamento?mes=${ano}-01`);
    await page.getByRole("button", { name: "Gerar PDF" }).click();
    await expect(aviso(page, "PDF gerado.")).toBeVisible();

    // Reabrir pede motivo; com ele, o mês volta a aceitar lançamento.
    await page.getByLabel("Motivo", { exact: true }).fill("curto");
    await page.getByRole("button", { name: "Reabrir o mês" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "pelo menos 10 letras" })).toBeVisible();
    await page.getByLabel("Motivo", { exact: true }).fill("Falta lançar um abastecimento");
    await page.getByRole("button", { name: "Reabrir o mês" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Mês reaberto." })).toBeVisible();
    await lancar();
    await expect(page).toHaveURL(/\/abastecimentos\?mes=/);

    // Fecha de novo, entrega, e o mês entregue não reabre.
    await page.goto(`/fechamento?mes=${ano}-01`);
    await page.getByRole("button", { name: "Fechar o mês" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Mês fechado." })).toBeVisible();
    await page.getByLabel("Quem recebeu na contabilidade").fill("Servidor Fictício");
    await page.getByRole("button", { name: "Registrar entrega" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Entrega registrada." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reabrir o mês" })).toHaveCount(0);
    await expect(page.getByText(/Entregue em .* a Servidor Fictício/)).toBeVisible();
    await semViolacoes(page);

    await page.goto("/fechamento/arquivos");
    await expect(page.getByRole("link", { name: `janeiro de ${ano}` })).toBeVisible();
    await expect(page.getByText("Entregue", { exact: true })).toBeVisible();
    await semViolacoes(page);
    await page.goto(`/fechamento/erros?mes=${ano}-01`);
    await expect(page.getByText("Nenhum erro neste mês.")).toBeVisible();
  });
});
