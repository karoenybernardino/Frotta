import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("transporte escolar", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");

  test("sem módulo avisa; com módulo cria a rota, inclui o aluno e mostra o custo", async ({ page }) => {
    test.setTimeout(180_000);
    const { banco, entidade, codigos, unidade } = await criarEntidade("ESC", ["gestor_geral"]);
    await entrar(page, codigos.gestor_geral!);
    await page.goto("/escolar/rotas");
    await expect(page.getByText("está desligado")).toBeVisible();

    const ok = async (r: PromiseLike<{ error: unknown }>) => expect((await r).error).toBeNull();
    await ok(banco.from("confirmacoes_escolar").insert({ entidade_id: entidade, base_legal: true, aviso_publicado: true, ripd_assinado: true, encarregado_indicado: true, confirmado_por: entidade }));
    await ok(banco.from("entidade_modulos").insert({ entidade_id: entidade, modulo: "escolar_pacientes", ativo: true, motivo: "Teste" }));
    await ok(banco.from("unidades").insert({ id: unidade, entidade_id: entidade, nome: "Educação de Teste" }));

    await page.goto("/veiculos/novo");
    await page.getByLabel("Marca").fill("Marca");
    await page.getByLabel("Modelo e versão").fill("Onibus Teste");
    await page.getByLabel("Ano de fabricação").fill("2020");
    await page.getByLabel("Ano do modelo").fill("2020");
    await page.getByLabel("Hodômetro no cadastro (km)").fill("100");
    await page.getByLabel("Lugares (passageiros)").fill("30");
    await page.getByLabel("Entrou na frota em").fill("2026-01-02");
    await page.getByRole("button", { name: "Salvar veículo" }).click();
    await expect(page).toHaveURL(/\/veiculos\/[0-9a-f-]{36}/);

    await page.goto("/condutores/novo");
    await page.getByLabel("Nome completo").fill("Condutor Ficticio");
    await page.getByLabel("Matrícula").fill("123");
    await page.getByLabel("Vínculo", { exact: true }).selectOption("efetivo");
    await page.getByLabel("Secretaria", { exact: true }).selectOption({ label: "Educação de Teste" });
    await page.getByLabel("CPF", { exact: true }).fill("529.982.247-25");
    await page.getByLabel("RG", { exact: true }).fill("1234567");
    await page.getByLabel("Número da CNH").fill("00000000001");
    await page.getByLabel("Categoria da CNH").selectOption("D");
    await page.getByLabel("Primeira habilitação").fill("2010-01-01");
    await page.getByLabel("Validade da CNH").fill("2030-01-01");
    await page.getByLabel("Transporte escolar").check();
    await page.getByRole("button", { name: "Cadastrar condutor" }).click();
    await expect(page).toHaveURL(/\/condutores(\/[0-9a-f-]{36})?$/);

    await page.goto("/escolar/rotas");
    await page.getByLabel("Nome da rota").fill("Rota Teste");
    await page.getByLabel("Escola", { exact: true }).fill("Escola Ficticia");
    await page.getByLabel("Km por dia").fill("40");
    await page.getByLabel("Paradas (uma por linha)").fill("Parada um\nParada dois");
    await page.getByRole("button", { name: "Criar rota" }).click();
    await expect(aviso(page, "Rota criada")).toBeVisible();
    await semViolacoes(page);

    await page.goto("/escolar/alunos");
    await page.getByLabel("Nome do aluno").fill("Aluno Ficticio");
    await page.getByRole("button", { name: "Incluir", exact: true }).click();
    await expect(page.getByRole("cell", { name: "Aluno Ficticio" })).toBeVisible();
    await semViolacoes(page);

    await page.goto("/escolar/tfd");
    await page.getByLabel("Data", { exact: true }).fill("2030-01-01");
    await page.getByLabel("Hora", { exact: true }).fill("08:00");
    await page.getByLabel("Destino (cidade)").fill("Cidade Ficticia");
    await page.getByLabel("Unidade de saúde").fill("Hospital Ficticio");
    await page.getByLabel("Códigos dos pacientes").fill("TFD-001");
    await page.getByRole("button", { name: "Agendar" }).click();
    await expect(page.getByRole("cell", { name: "TFD-001" })).toBeVisible();
    await semViolacoes(page);

    await page.goto("/escolar/custos");
    await expect(page.getByRole("cell", { name: "Rota Teste" })).toBeVisible();
    await semViolacoes(page);
    for (const formato of ["pdf", "xlsx", "csv"]) {
      expect((await page.request.get(`/relatorios/baixar?rel=escolar&formato=${formato}`)).status(), formato).toBe(200);
    }
  });
});
