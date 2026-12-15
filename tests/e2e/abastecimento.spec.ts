import { expect, test } from "@playwright/test";
import { criarEntidade, prepararCombustivel, semBanco, semViolacoes } from "./apoio";

test.describe("abastecimento", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;
  let veiculo: string;
  let estado: Awaited<ReturnType<typeof prepararCombustivel>>["estado"];

  test.beforeAll(async ({ browser }) => {
    const { banco, entidade, codigos: c } = await criarEntidade("ABA", ["administrador", "gestor_geral"]);
    codigos = c;
    ({ veiculo, estado } = await prepararCombustivel(browser, {
      codigos, entidade, banco, modelo: "Ambulancia Teste", tanque: "50", km: "1000", fornecedor: "posto", documento: "00.000.000/0001-91",
    }));
  });

  test("lança, vê na lista e a trava do hodômetro recusa", async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await (await browser.newContext({ storageState: estado })).newPage();
    const lancar = async (km: string) => {
      await page.goto(`/abastecimentos/novo?veiculo=${veiculo}`);
      await page.getByLabel("Hodômetro no painel (km)").fill(km);
      await page.getByLabel("Litros", { exact: true }).fill("40,5");
      await page.getByLabel("Preço por litro (R$)").fill("6,59");
      await page.getByLabel("Servidor que abasteceu").fill("Servidor Fictício");
      await page.getByLabel("CPF do servidor").fill("529.982.247-25");
      await page.getByRole("button", { name: "Salvar abastecimento" }).click();
    };

    await page.goto(`/abastecimentos/novo?veiculo=${veiculo}`);
    await page.getByLabel("Hodômetro no painel (km)").fill("999");
    await expect(page.getByText("Hodômetro não cresce")).toBeVisible();
    await page.getByLabel("Litros", { exact: true }).fill("50,001");
    await expect(page.getByText("Acima da capacidade do tanque")).toBeVisible();

    await lancar("1000");
    await page.waitForTimeout(1500);
    expect((await page.getByRole("alert").allTextContents()).filter((t) => t.trim())).toEqual([]); // mostra o erro do banco no log do CI
    await expect(page).toHaveURL(/\/abastecimentos\?mes=/);
    await expect(page.getByRole("cell", { name: "Ambulancia Teste" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Servidor Fictício" })).toBeVisible();

    await lancar("999");
    await expect(page.getByRole("alert").filter({ hasText: "menor que a última leitura" })).toBeVisible();
    await lancar("1000");
    await expect(page.getByRole("alert").filter({ hasText: "com este hodômetro" })).toBeVisible();

    await page.goto("/abastecimentos");
    await semViolacoes(page);
  });
});
