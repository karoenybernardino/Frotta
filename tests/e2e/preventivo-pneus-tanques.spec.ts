import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, criarVeiculoDestinado, prepararCombustivel, semBanco, semViolacoes } from "./apoio";

test.describe("preventivo, pneus, substituto e tanque próprio", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  const ano = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));
  let estado: Awaited<ReturnType<typeof prepararCombustivel>>["estado"];

  test.beforeAll(async ({ browser }) => {
    const { banco, entidade, codigos } = await criarEntidade("PNT", ["administrador", "gestor_geral"]);
    ({ estado } = await prepararCombustivel(browser, {
      codigos, entidade, banco, modelo: "Caminhonete B", placa: "ABC1D23", tanque: "60", km: "100", fornecedor: "posto", documento: "00.000.000/0001-91",
    }));
    const { error } = await banco.from("entidade_modulos").insert({ entidade_id: entidade, modulo: "manutencao", ativo: true, motivo: "teste" });
    expect(error).toBeNull();
  });

  test("plano vencido, pneu ilegal, substituição e movimento do tanque", async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await (await browser.newContext({ storageState: estado })).newPage();
    const veiculo = "ABC1D23, Marca Caminhonete B";

    // Plano por km: última revisão em 50 km, a cada 40: já passou.
    await page.goto("/planos");
    await semViolacoes(page);
    await page.getByLabel("Veículo", { exact: true }).selectOption({ label: veiculo });
    await page.getByLabel("Item").fill("Troca de óleo");
    await page.getByLabel("A cada").fill("40");
    await page.getByLabel("Leitura da última revisão").fill("50");
    await page.getByRole("button", { name: "Salvar plano" }).click();
    await expect(page.getByRole("cell", { name: "Vencida" })).toBeVisible();
    await semViolacoes(page);

    // Pneu com sulco abaixo do mínimo legal.
    await page.goto("/pneus");
    await page.getByLabel("Veículo", { exact: true }).selectOption({ label: veiculo });
    await page.getByLabel("Posição").first().fill("DE");
    await page.getByLabel("Número de fogo").fill("F-001");
    await page.getByLabel("Km do veículo").fill("100");
    await page.getByLabel("Sulco (mm)").fill("1,5");
    await page.getByRole("button", { name: "Registrar pneu" }).click();
    await expect(page.getByRole("cell", { name: "Ilegal: trocar já" })).toBeVisible();
    await semViolacoes(page);

    // Substituição: o mesmo veículo não entra em duas.
    await criarVeiculoDestinado(page, ano, { modelo: "Substituta", placa: "XYZ9A87", tanque: "60", km: "100" });
    await page.goto("/substituicoes");
    await page.getByLabel("Veículo parado").selectOption({ label: veiculo });
    await page.getByLabel("Substituto", { exact: true }).selectOption({ label: "XYZ9A87, Marca Substituta" });
    await page.getByLabel("Motivo (ordem de serviço)").fill("OS 0001 na oficina");
    await page.getByRole("button", { name: "Registrar" }).click();
    await expect(page.getByRole("cell", { name: "Em andamento" })).toBeVisible();
    await page.getByLabel("Veículo parado").selectOption({ label: "XYZ9A87, Marca Substituta" });
    await page.getByLabel("Substituto", { exact: true }).selectOption({ label: veiculo });
    await page.getByLabel("Motivo (ordem de serviço)").fill("OS 0002 na oficina");
    await page.getByRole("button", { name: "Registrar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "outra substituição ativa" })).toBeVisible();
    await semViolacoes(page);

    // Tanque: cria, recebe, abastece e ajusta.
    await page.goto("/tanques");
    await page.getByLabel("Nome", { exact: true }).fill("Tanque Central");
    await page.getByLabel("Combustível", { exact: true }).selectOption("D");
    await page.getByLabel("Capacidade (L)").fill("5000");
    await page.getByLabel("Estoque mínimo (L)").fill("500");
    await page.getByRole("button", { name: "Salvar tanque" }).click();
    await expect(aviso(page, "Tanque salvo.")).toBeVisible();
    await expect(page.getByRole("cell", { name: "Tanque Central" })).toBeVisible();

    await page.goto("/tanques/entrada");
    await semViolacoes(page);
    await page.getByLabel("Tanque", { exact: true }).selectOption({ label: "Tanque Central" });
    await page.getByLabel("Fornecedor").selectOption({ label: "Fornecedor Fictício Teste" });
    await page.getByLabel("Litros").fill("6000");
    await page.getByLabel("Preço por litro (R$)").fill("5,50");
    await page.getByLabel("Nota fiscal").fill("NF-1");
    await page.getByRole("button", { name: "Registrar entrada" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Passa da capacidade do tanque" })).toBeVisible();
    await page.getByLabel("Litros").fill("2000");
    await page.getByRole("button", { name: "Registrar entrada" }).click();
    await expect(page).toHaveURL(/\/tanques$/);
    await expect(page.getByRole("cell", { name: "2.000", exact: true }).first()).toBeVisible();

    await page.goto("/tanques/saida");
    await semViolacoes(page);
    await page.getByLabel("Tanque de saída").first().selectOption({ label: "Tanque Central" });
    await page.getByLabel("Veículo", { exact: true }).selectOption({ label: veiculo });
    await page.getByLabel("Litros").first().fill("50");
    await page.getByLabel("Hodômetro (km)").fill("150");
    await page.getByRole("button", { name: "Registrar saída" }).click();
    await expect(page).toHaveURL(/\/tanques$/);
    await expect(page.getByRole("cell", { name: "1.950", exact: true })).toBeVisible();

    await page.goto("/tanques/ajuste");
    await semViolacoes(page);
    await page.getByLabel("Tanque", { exact: true }).selectOption({ index: 1 });
    await page.getByLabel("Medição real (L)").fill("1900");
    await page.getByLabel("Justificativa").fill("Evaporação e erro de leitura da régua.");
    await page.getByRole("button", { name: "Ajustar saldo" }).click();
    await expect(page).toHaveURL(/\/tanques$/);
    await expect(page.getByRole("cell", { name: "1.900", exact: true })).toBeVisible();
    await expect(page.getByText(/diferença acima de 2%/)).toBeVisible();
    await semViolacoes(page);
  });
});
