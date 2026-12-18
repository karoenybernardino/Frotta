import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("frota ao vivo e presença no posto", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    const e = await criarEntidade("FAV", ["gestor_geral", "motorista"]);
    codigos = e.codigos;
    const gravar = async (tabela: string, linha: Record<string, unknown>) => {
      const { error } = await e.banco.from(tabela).insert(linha);
      expect(error).toBeNull();
    };
    const veiculo = randomUUID();
    const condutor = randomUUID();
    await gravar("veiculos", { id: veiculo, entidade_id: e.entidade, marca: "Marca", modelo: "Modelo Vivo", ano_fabricacao: 2024, ano_modelo: 2024, combustivel: "D", tipo_veiculo: "Z", vinculacao: "P", data_entrada: "2026-01-02", odometro: 1000 });
    await gravar("condutores", { id: condutor, entidade_id: e.entidade, unidade_id: e.unidade, usuario_id: e.ids.motorista, nome: "Motorista Fictício", matricula: "1001", vinculo: "efetivo", cpf: "52998224725", rg: "1234567", cnh_numero: "12345678901", cnh_categoria: "D", primeira_habilitacao: "2010-01-01", cnh_validade: "2035-01-01" });
    await gravar("viagens", { entidade_id: e.entidade, veiculo_id: veiculo, condutor_id: condutor, odometro_saida: 1000 });
    await gravar("fornecedores", { entidade_id: e.entidade, tipo: "posto", tipo_doc: "1", documento: "00000000000191", nome: "Posto Fictício Um", latitude: -3.73, longitude: -38.52 });
  });

  test("o motorista envia a posição e marca presença; o gestor vê o veículo", async ({ browser }) => {
    const celular = await browser.newContext({ permissions: ["geolocation"], geolocation: { latitude: -3.73, longitude: -38.52, accuracy: 5 } });
    const motorista = await celular.newPage();
    await entrar(motorista, codigos.motorista!);
    await expect(motorista.getByRole("status").filter({ hasText: "sua localização está sendo enviada" })).toBeVisible();
    await motorista.goto("/m/posto");
    await motorista.getByLabel("Posto", { exact: true }).selectOption({ label: "Posto Fictício Um" });
    await motorista.getByRole("button", { name: "Estou no posto" }).click();
    await expect(aviso(motorista, "você está no posto")).toBeVisible();
    await semViolacoes(motorista);
    // Volta a /m para o envio rodar de novo.
    await motorista.goto("/m");

    const gestor = await (await browser.newContext()).newPage();
    await entrar(gestor, codigos.gestor_geral!);
    await expect(async () => {
      await gestor.goto("/frota-ao-vivo");
      await expect(gestor.getByRole("button", { name: /Modelo Vivo.*Motorista Fictício.*Parado/ })).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });
    await semViolacoes(gestor);
  });
});
