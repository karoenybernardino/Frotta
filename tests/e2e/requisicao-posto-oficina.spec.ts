import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, prepararCombustivel, semBanco, semViolacoes } from "./apoio";

test.describe("requisição, posto, nota e cotação de oficina", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let sessaoGestor: Awaited<ReturnType<typeof prepararCombustivel>>["estado"];
  let ctx: Awaited<ReturnType<typeof criarEntidade>>;
  const ano = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));

  test.beforeAll(async ({ browser }) => {
    ctx = await criarEntidade("REQ", ["administrador", "gestor_geral", "posto", "oficina"]);
    // Segundo administrador: o primeiro já gasta o primeiro acesso dentro de prepararCombustivel.
    const { banco, entidade } = ctx;
    const conta = await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: "Provisoria123", email_confirm: true });
    expect(conta.error).toBeNull();
    const id = conta.data.user!.id;
    const codigoAdmin2 = `REQ-${Math.floor(Math.random() * 9000) + 1000}`;
    ctx.codigos.admin2 = codigoAdmin2;
    expect((await banco.from("usuarios").insert({ id, entidade_id: entidade, codigo_acesso: codigoAdmin2, nome: "Pessoa admin2" })).error).toBeNull();
    expect((await banco.from("vinculos").insert({ entidade_id: entidade, usuario_id: id, unidade_id: null, papel: "administrador" })).error).toBeNull();
    const { estado } = await prepararCombustivel(browser, {
      codigos: ctx.codigos, entidade, banco, modelo: "Caminhonete B", placa: "ABC1D23", tanque: "60", km: "100", fornecedor: "posto", documento: "00.000.000/0001-91",
    });
    sessaoGestor = estado;
    const { error } = await banco.from("entidade_modulos").insert({ entidade_id: entidade, modulo: "manutencao", ativo: true, motivo: "teste" });
    expect(error).toBeNull();
  });

  test("o gestor emite, o posto confirma, a nota confere e a oficina orça", async ({ browser }) => {
    test.setTimeout(240_000);
    const gestor = await (await browser.newContext({ storageState: sessaoGestor })).newPage();

    // Oficina cadastrada pelo gestor.
    await gestor.goto("/fornecedores/novo");
    await gestor.getByLabel("Nome", { exact: true }).fill("Oficina Fictícia Teste");
    await gestor.getByLabel("Tipo", { exact: true }).selectOption("oficina");
    await gestor.getByLabel("Número do documento").fill("00.000.000/0003-53");
    await gestor.getByRole("button", { name: "Salvar fornecedor" }).click();
    await expect(gestor.getByRole("heading", { level: 1 })).toHaveText("Oficina Fictícia Teste");

    // O administrador liga o posto e a oficina aos fornecedores.
    const admin = await (await browser.newContext()).newPage();
    await entrar(admin, ctx.codigos.admin2!);
    for (const [papel, fornecedor] of [["posto", "Fornecedor Fictício Teste"], ["oficina", "Oficina Fictícia Teste"]] as const) {
      const { data } = await ctx.banco.from("usuarios").select("id").eq("codigo_acesso", ctx.codigos[papel]!).single();
      await admin.goto(`/administracao/usuarios/${data!.id}`);
      await admin.getByLabel(papel === "posto" ? "Posto" : "Oficina", { exact: true }).selectOption({ label: fornecedor });
      await admin.getByRole("button", { name: "Vincular" }).click();
      await expect(aviso(admin, "Fornecedor vinculado.")).toBeVisible();
    }

    // Requisição.
    await gestor.goto("/requisicoes/nova");
    await semViolacoes(gestor);
    await gestor.getByLabel("Veículo", { exact: true }).selectOption({ label: "ABC1D23, Marca Caminhonete B" });
    await gestor.getByLabel("Posto", { exact: true }).selectOption({ label: "Fornecedor Fictício Teste" });
    await gestor.getByLabel("Combustível", { exact: true }).selectOption("D");
    await gestor.getByLabel("Limite de litros").fill("70");
    await gestor.getByRole("button", { name: "Emitir requisição" }).click();
    await expect(gestor.getByRole("alert").filter({ hasText: "capacidade do tanque" })).toBeVisible();
    await gestor.getByLabel("Limite de litros").fill("30");
    await gestor.getByRole("button", { name: "Emitir requisição" }).click();
    await expect(gestor.getByRole("heading", { level: 1 })).toHaveText(`REQ-${ano}-0001`);
    const codigo = `REQ-${ano}-0001`;
    await expect(gestor.getByRole("img", { name: `QR Code da requisição ${codigo}` })).toBeVisible();

    // Posto confere o código e confirma.
    const posto = await (await browser.newContext()).newPage();
    await entrar(posto, ctx.codigos.posto!, false);
    await posto.goto("/inicio");
    await expect(posto).toHaveURL(/\/posto$/);
    await semViolacoes(posto);
    await posto.getByLabel("Código", { exact: true }).fill("REQ-2020-0099");
    await posto.getByRole("button", { name: "Conferir código" }).click();
    await expect(posto.getByRole("alert").filter({ hasText: "Código não encontrado" })).toBeVisible();
    await posto.getByLabel("Código", { exact: true }).fill(codigo.toLowerCase());
    await posto.getByRole("button", { name: "Conferir código" }).click();
    await expect(posto.getByRole("heading", { name: codigo })).toBeVisible();
    await posto.getByLabel("Hodômetro (km)").fill("150");
    await posto.getByLabel("Litros", { exact: true }).fill("31");
    await posto.getByLabel("Preço por litro (R$)").fill("5,50");
    await posto.getByLabel("CPF de quem recebeu").fill("529.982.247-25");
    await posto.getByLabel("Nome de quem recebeu").fill("Servidor Fictício");
    await posto.getByRole("button", { name: "Confirmar abastecimento" }).click();
    await expect(posto.getByRole("alert").filter({ hasText: "Acima do que a requisição autorizou" })).toBeVisible();
    await posto.getByLabel("Litros", { exact: true }).fill("30");
    await posto.getByRole("button", { name: "Confirmar abastecimento" }).click();
    await expect(posto).toHaveURL(/\/posto\/historico$/);
    await expect(posto.getByRole("cell", { name: "Abastecido" })).toBeVisible();
    await semViolacoes(posto);
    // O código só vale uma vez.
    await posto.goto("/posto");
    await posto.getByLabel("Código", { exact: true }).fill(codigo);
    await posto.getByRole("button", { name: "Conferir código" }).click();
    await expect(posto.getByRole("alert").filter({ hasText: "Este QR já foi usado" })).toBeVisible();

    // Gestor vê a requisição abastecida e confere a nota: 30 L × R$ 5,50 = R$ 165,00.
    await gestor.goto("/requisicoes");
    await semViolacoes(gestor);
    await expect(gestor.getByRole("cell", { name: "Abastecido" })).toBeVisible();
    await gestor.goto("/notas-posto");
    await gestor.getByLabel("Posto", { exact: true }).selectOption({ label: "Fornecedor Fictício Teste" });
    await gestor.getByLabel("Número da nota").fill("NF-0001");
    await gestor.getByLabel("Valor da nota (R$)").fill("165,00");
    await gestor.getByLabel("Período: início").fill(`${ano}-01-01`);
    await gestor.getByLabel("Período: fim").fill(`${ano}-12-31`);
    await gestor.getByRole("button", { name: "Conferir e registrar" }).click();
    await expect(gestor.getByRole("cell", { name: "Confere" })).toBeVisible();
    await semViolacoes(gestor);

    // Pedido de serviço: a oficina orça, o gestor escolhe.
    await gestor.goto("/manutencao/pedidos/novo");
    await gestor.getByLabel("Veículo", { exact: true }).selectOption({ label: "ABC1D23, Marca Caminhonete B" });
    await gestor.getByLabel("Problema").fill("Freio fazendo barulho forte ao frear");
    await gestor.getByLabel("Oficina Fictícia Teste").check();
    await gestor.getByRole("button", { name: "Enviar às oficinas" }).click();
    await expect(gestor.getByRole("heading", { level: 1 })).toContainText(`0001/${ano}`);
    const pedido = gestor.url();

    const oficina = await (await browser.newContext()).newPage();
    await entrar(oficina, ctx.codigos.oficina!, false);
    await oficina.goto("/oficina");
    await semViolacoes(oficina);
    await oficina.getByLabel("Valor (R$)").fill("800,00");
    await oficina.getByLabel("Prazo (dias)").fill("5");
    await oficina.getByRole("button", { name: "Enviar orçamento" }).click();
    await expect(oficina.getByText(/Seu orçamento: R\$ 800/)).toBeVisible();

    await gestor.goto(pedido);
    await semViolacoes(gestor);
    await gestor.getByRole("button", { name: "Escolher" }).click();
    await expect(gestor.getByRole("cell", { name: "Escolhida" })).toBeVisible();

    await oficina.goto("/oficina");
    await oficina.getByRole("button", { name: "Concluir serviço" }).click();
    await expect(oficina.getByText("Serviço concluído")).toBeVisible();
  });
});
