import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

const ANO = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));

test.describe("destinação, baixa e virada", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    const e = await criarEntidade("DES", ["gestor_geral"]);
    codigos = e.codigos;
    const base = { entidade_id: e.entidade, marca: "Marca", ano_fabricacao: 2024, ano_modelo: 2024, combustivel: "D", tipo_veiculo: "Z" };
    // Um veículo para destinar e baixar; outro já destinado no ano passado, para a virada.
    const veiculos = await e.banco
      .from("veiculos")
      .insert([
        { ...base, modelo: "Novo", vinculacao: "P", data_entrada: `${ANO}-01-02` },
        { ...base, modelo: "Antigo", vinculacao: "P", data_entrada: `${ANO - 1}-01-02` },
      ])
      .select("id, modelo");
    expect(veiculos.error).toBeNull();
    for (const ano of [ANO - 1, ANO]) {
      const orgao = await e.banco.from("orgaos").insert({ entidade_id: e.entidade, exercicio: ano, codigo: "10", nome: "Saúde Fictícia" }).select("id").single();
      expect(orgao.error).toBeNull();
      const uos = await e.banco
        .from("unidades_orcamentarias")
        .insert([
          { entidade_id: e.entidade, orgao_id: orgao.data!.id, codigo: "1001", nome: "Hospital Fictício" },
          { entidade_id: e.entidade, orgao_id: orgao.data!.id, codigo: "1002", nome: "Posto Fictício" },
        ])
        .select("id, codigo");
      expect(uos.error).toBeNull();
      if (ano === ANO - 1) {
        const d = await e.banco.from("destinacoes").insert({
          entidade_id: e.entidade,
          veiculo_id: veiculos.data!.find((v) => v.modelo === "Antigo")!.id,
          uo_id: uos.data!.find((u) => u.codigo === "1001")!.id,
          exercicio: ano,
          data_inclusao: `${ano}-02-01`,
          odometro: 10,
          finalidade: "2",
          referencia: ano * 100 + 2,
          ja_no_sim: true,
        });
        expect(d.error).toBeNull();
      }
    }
  });

  test("destina, baixa com nova destinação, gera o termo e vira o ano", async ({ page }) => {
    await entrar(page, codigos.gestor_geral!);
    await page.goto("/destinacao/virada");
    await page.getByLabel("Hodômetro de Antigo em 31/12").fill("500");
    await page.getByRole("button", { name: `Gerar destinações de ${ANO}` }).click();
    await expect(aviso(page, "1 destinações geradas.")).toBeVisible();
    await semViolacoes(page);

    await page.goto("/destinacao");
    await page.getByLabel("Veículo").selectOption({ label: "Sem placa · Marca Novo" });
    await page.getByLabel("Órgão e unidade orçamentária").selectOption({ label: "10.1001 Hospital Fictício" });
    await page.getByLabel("Data de inclusão").fill(`${ANO}-01-05`);
    await page.getByLabel("Finalidade", { exact: true }).selectOption("2");
    await page.getByLabel("Hodômetro na inclusão (km)").fill("10");
    await page.getByRole("button", { name: "Salvar destinação" }).click();
    await expect(aviso(page, "Destinação salva.")).toBeVisible();
    await semViolacoes(page);

    await page.getByRole("row", { name: /Marca Novo/ }).getByRole("link", { name: "Dar baixa" }).click();
    await page.getByLabel("Motivo").selectOption("2");
    await page.getByLabel("Data da baixa").fill(`${ANO}-01-10`);
    await page.getByLabel("Hodômetro na baixa (km)").fill("90");
    await page.getByLabel("Nova unidade (mudança de unidade)").selectOption({ label: "10.1002 Posto Fictício" });
    await page.getByRole("button", { name: "Conferir baixa" }).click();
    await semViolacoes(page);
    await page.getByRole("button", { name: "Dar baixa" }).click();
    await expect(page.getByText("Mudança de unidade, 90 km.")).toBeVisible();

    await page.getByRole("button", { name: "Gerar PDF" }).last().click();
    await expect(aviso(page, "PDF gerado.")).toBeVisible();
    await semViolacoes(page);

    // Máquina não vai ao SIM: o pacote do mês sai vazio.
    const resposta = await page.request.get(`/veiculos/sim?mes=${ANO}01`);
    expect(resposta.status()).toBe(200);
    expect(await resposta.text()).toContain("Não há registros");
  });
});
