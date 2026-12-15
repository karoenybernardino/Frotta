import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco } from "./apoio";

const ANO = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));

test.describe("importação do cartão", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    const { banco, entidade, codigos: c } = await criarEntidade("IMP", ["gestor_geral"]);
    codigos = c;
    const ok = <T extends { error: unknown }>(r: T) => {
      expect(r.error).toBeNull();
      return r;
    };
    const orgao = randomUUID();
    const uo = randomUUID();
    const veiculo = randomUUID();
    ok(await banco.from("entidade_modulos").insert({ entidade_id: entidade, modulo: "combustivel", ativo: true, motivo: "teste" }));
    ok(await banco.from("orgaos").insert({ id: orgao, entidade_id: entidade, exercicio: ANO, codigo: "10", nome: "Saúde Fictícia" }));
    ok(await banco.from("unidades_orcamentarias").insert({ id: uo, entidade_id: entidade, orgao_id: orgao, codigo: "1001", nome: "Hospital Fictício" }));
    ok(
      await banco.from("veiculos").insert({
        id: veiculo, entidade_id: entidade, placa: "IMP1D23", marca: "Marca", modelo: "Van Teste", ano_fabricacao: 2024, ano_modelo: 2024,
        combustivel: "D", tipo_veiculo: "Z", vinculacao: "P", data_entrada: `${ANO}-01-02`, odometro: 1000, capacidade_tanque: 80,
      }),
    );
    ok(
      await banco.from("destinacoes").insert({
        entidade_id: entidade, veiculo_id: veiculo, uo_id: uo, exercicio: ANO, data_inclusao: `${ANO}-01-02`, odometro: 1000, finalidade: "2", referencia: ANO * 100 + 1,
      }),
    );
    ok(await banco.from("fornecedores").insert({ entidade_id: entidade, tipo: "administradora", tipo_doc: "1", documento: "00000000000272", nome: "Administradora Fictícia" }));
  });

  test("confere sem gravar, importa o que passa e deixa a linha travada de fora", async ({ page }) => {
    test.setTimeout(120_000);
    await entrar(page, codigos.gestor_geral!);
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
    await expect(page.getByRole("status")).toContainText("3 linhas lidas: 1 podem entrar, 2 travaram. Nada foi gravado ainda.");
    await expect(page.getByText("Placa não cadastrada na frota")).toBeVisible();
    await page.getByRole("button", { name: /Importar 1 linhas/ }).click();
    await expect(page.getByRole("status")).toContainText("1 entraram, 2 travaram.");
    await page.goto("/abastecimentos");
    await expect(page.getByRole("link", { name: /Abrir o abastecimento de IMP1D23/ })).toHaveCount(1);
  });
});
