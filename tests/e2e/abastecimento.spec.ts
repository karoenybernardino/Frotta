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

    // Ficha do lançamento: prova anexada entra no selo; cancelar libera o hodômetro.
    await page.goto("/abastecimentos");
    await page.getByRole("link", { name: /^Abrir o abastecimento de Ambulancia Teste/ }).click();
    await expect(page.getByText("0 de 5 provas")).toBeVisible();
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    await page.getByLabel("Foto da bomba", { exact: true }).setInputFiles({ name: "bomba-ficticia.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("link", { name: "bomba-ficticia.png" })).toBeVisible();
    await expect(page.getByText("1 de 5 provas")).toBeVisible();
    await semViolacoes(page);
    await page.getByText("Lançado errado? Cancele e lance de novo").click();
    await page.getByLabel("Motivo", { exact: true }).last().fill("Lançado no veículo errado");
    await page.getByRole("button", { name: "Cancelar este lançamento" }).click();
    await expect(page.getByText("Cancelado em")).toBeVisible();
    await lancar("1000");
    await expect(page).toHaveURL(/\/abastecimentos\?mes=/);

    await page.goto("/abastecimentos");
    await semViolacoes(page);
  });
});
