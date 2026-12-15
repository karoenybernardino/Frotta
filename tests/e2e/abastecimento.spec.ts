import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

const ANO = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));

test.describe("abastecimento", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;
  let veiculo: string;

  test.beforeAll(async () => {
    const { banco, entidade, codigos: c } = await criarEntidade("ABA", ["gestor_geral"]);
    codigos = c;
    const ok = <T extends { error: unknown }>(r: T) => {
      expect(r.error).toBeNull();
      return r;
    };
    const orgao = randomUUID();
    const uo = randomUUID();
    veiculo = randomUUID();
    ok(await banco.from("entidade_modulos").insert({ entidade_id: entidade, modulo: "combustivel", ativo: true, motivo: "teste" }));
    ok(await banco.from("orgaos").insert({ id: orgao, entidade_id: entidade, exercicio: ANO, codigo: "10", nome: "Saúde Fictícia" }));
    ok(await banco.from("unidades_orcamentarias").insert({ id: uo, entidade_id: entidade, orgao_id: orgao, codigo: "1001", nome: "Hospital Fictício" }));
    ok(
      await banco.from("veiculos").insert({
        id: veiculo, entidade_id: entidade, marca: "Marca", modelo: "Ambulancia Teste", ano_fabricacao: 2024, ano_modelo: 2024, combustivel: "D",
        tipo_veiculo: "Z", vinculacao: "P", data_entrada: `${ANO}-01-02`, odometro: 1000, capacidade_tanque: 50,
      }),
    );
    ok(
      await banco.from("destinacoes").insert({
        entidade_id: entidade, veiculo_id: veiculo, uo_id: uo, exercicio: ANO, data_inclusao: `${ANO}-01-02`, odometro: 1000, finalidade: "2", referencia: ANO * 100 + 1,
      }),
    );
    ok(await banco.from("fornecedores").insert({ entidade_id: entidade, tipo: "posto", tipo_doc: "1", documento: "00000000000191", nome: "Posto Fictício Teste" }));
  });

  test("lança, vê na lista e a trava do hodômetro recusa", async ({ page }) => {
    test.setTimeout(120_000);
    await entrar(page, codigos.gestor_geral!);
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
    await expect(page.getByRole("status").filter({ hasText: "impede salvar" })).toBeVisible();
    await page.getByLabel("Litros", { exact: true }).fill("50,001");
    await expect(page.getByText("Acima da capacidade do tanque")).toBeVisible();

    await lancar("1000");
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
