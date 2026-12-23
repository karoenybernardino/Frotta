import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, criarMaquina, entrar, semBanco, semViolacoes, tecladoEZoom } from "./apoio";

test.describe("frota ao vivo e presença no posto", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("FAV", ["gestor_geral", "motorista"]));
  });

  test("o motorista envia a posição e marca presença; o gestor vê o veículo", async ({ browser }) => {
    test.setTimeout(150_000);
    // O gestor prepara pela tela: a chave de serviço não grava nas tabelas da frota.
    const gestor = await (await browser.newContext()).newPage();
    await entrar(gestor, codigos.gestor_geral!);
    await criarMaquina(gestor, "Modelo Vivo", "P");

    await gestor.goto("/condutores/novo");
    await gestor.getByLabel("Nome completo").fill("Motorista Fictício");
    await gestor.getByLabel("Matrícula").fill("1001");
    await gestor.getByLabel("Vínculo", { exact: true }).selectOption("efetivo");
    await gestor.getByLabel("Secretaria", { exact: true }).selectOption({ label: "Unidade de Teste" });
    await gestor.getByLabel("CPF", { exact: true }).fill("529.982.247-25");
    await gestor.getByLabel("RG", { exact: true }).fill("2003001");
    await gestor.getByLabel("Número da CNH").fill("12345678901");
    await gestor.getByLabel("Categoria da CNH").selectOption("D");
    await gestor.getByLabel("Primeira habilitação").fill("2004-03-15");
    await gestor.getByLabel("Validade da CNH").fill("2035-01-01");
    await gestor.getByLabel("Login do motorista (opcional)").selectOption({ label: "Pessoa motorista" });
    await gestor.getByRole("button", { name: "Cadastrar condutor" }).click();
    await expect(gestor.getByRole("heading", { level: 1 })).toHaveText("Motorista Fictício");

    await gestor.goto("/uso/garagem");
    const veiculo = await gestor.getByLabel("Veículo", { exact: true }).locator("option", { hasText: "Modelo Vivo" }).textContent();
    await gestor.getByLabel("Veículo", { exact: true }).selectOption({ label: veiculo!.trim() });
    await gestor.getByLabel("Quem leva").selectOption({ label: "Motorista Fictício" });
    await gestor.getByLabel("Hodômetro (km)").first().fill("0");
    await gestor.getByRole("button", { name: "Registrar saída" }).click();
    await expect(aviso(gestor, "Saída registrada.")).toBeVisible();

    await gestor.goto("/fornecedores/novo");
    await gestor.getByLabel("Nome", { exact: true }).fill("Posto Fictício Um");
    await gestor.getByLabel("Número do documento").fill("00.000.000/0001-91");
    await gestor.getByRole("button", { name: "Salvar fornecedor" }).click();
    await expect(gestor.getByRole("heading", { level: 1 })).toHaveText("Posto Fictício Um");
    await gestor.getByLabel("Latitude").fill("-3.73");
    await gestor.getByLabel("Longitude").fill("-38.52");
    await gestor.getByRole("button", { name: "Salvar coordenadas" }).click();
    await expect(aviso(gestor, "Localização do posto salva.")).toBeVisible();

    const celular = await browser.newContext({ permissions: ["geolocation"], geolocation: { latitude: -3.73, longitude: -38.52, accuracy: 5 } });
    const motorista = await celular.newPage();
    await entrar(motorista, codigos.motorista!, false); // motorista não tem segundo fator
    await motorista.getByRole("button", { name: "Estou ciente" }).click(); // aviso de localização antes da primeira viagem
    await expect(motorista.getByRole("status").filter({ hasText: "sua localização está sendo enviada" })).toBeVisible();
    await motorista.goto("/m/posto");
    await motorista.getByLabel("Posto", { exact: true }).selectOption({ label: "Posto Fictício Um" });
    await motorista.getByRole("button", { name: "Estou no posto" }).click();
    await expect(aviso(motorista, "você está no posto")).toBeVisible();
    await semViolacoes(motorista);
    await tecladoEZoom(motorista);
    // Volta a /m para o envio da posição rodar.
    await motorista.goto("/m");

    await expect(async () => {
      await gestor.goto("/frota-ao-vivo");
      await expect(gestor.getByRole("button", { name: /Modelo Vivo.*Motorista Fictício.*Parado/ })).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });
    await semViolacoes(gestor);
  });
});
