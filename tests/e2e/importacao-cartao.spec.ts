import { expect, test } from "@playwright/test";
import { criarEntidade, prepararCombustivel, semBanco } from "./apoio";

const ANO = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));

test.describe("importação do cartão", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let estado: Awaited<ReturnType<typeof prepararCombustivel>>["estado"];

  test.beforeAll(async ({ browser }) => {
    const { banco, entidade, codigos } = await criarEntidade("IMP", ["administrador", "gestor_geral"]);
    ({ estado } = await prepararCombustivel(browser, {
      codigos, entidade, banco, modelo: "Van Teste", placa: "IMP1D23", tanque: "80", km: "1000", fornecedor: "administradora", documento: "00.000.000/0002-72",
    }));
  });

  test("confere sem gravar, importa o que passa e deixa a linha travada de fora", async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await (await browser.newContext({ storageState: estado })).newPage();
    await page.goto("/abastecimentos/importar");
    const csv = [
      "Data;Placa;Hodometro;Produto;Litros;Valor Unitario;CPF Condutor",
      `10/03/${ANO};IMP1D23;1.100;Diesel;40,000;6,00;52998224725`,
      `11/03/${ANO};IMP1D23;1.050;Diesel;40,000;6,00;52998224725`, // hodômetro menor: trava
      `12/03/${ANO};ZZZ0000;1.200;Diesel;40,000;6,00;52998224725`, // placa fora da frota
    ].join("\n");
    await page.getByLabel("Arquivo (.xlsx ou CSV)").setInputFiles({ name: "cartao.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf-8") });
    await page.getByRole("button", { name: "Ler arquivo" }).click();
    await page.getByRole("button", { name: "Conferir (não grava)" }).click();
    await expect(page.getByRole("status").filter({ hasText: "3 linhas lidas: 1 podem entrar, 2 travaram. Nada foi gravado ainda." })).toBeVisible();
    await expect(page.getByText("Placa não cadastrada na frota")).toBeVisible();
    await page.getByRole("button", { name: /Importar 1 linhas/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "1 entraram, 2 travaram." })).toBeVisible();
    await page.goto(`/abastecimentos?mes=${ANO}03`);
    await expect(page.getByRole("link", { name: /Abrir o abastecimento de IMP1D23/ })).toHaveCount(1);
  });
});
