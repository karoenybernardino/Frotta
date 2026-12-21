import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("LAI, LGPD, exportação e API", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");

  test("gestor responde pedido e administrador cria chave, lê pela API e exporta", async ({ browser, request }) => {
    test.setTimeout(180_000);
    const { codigos } = await criarEntidade("LAI", ["administrador", "gestor_geral"]);
    const gestor = await (await browser.newContext()).newPage();
    await entrar(gestor, codigos.gestor_geral!);
    await gestor.goto("/relatorios/lai");
    await gestor.getByLabel("Nome de quem pede").fill("Cidadão Fictício");
    await gestor.getByLabel("E-mail ou endereço para a resposta").fill("cidadao@exemplo.test");
    await gestor.getByLabel("Assunto").fill("Gastos com combustível");
    await gestor.getByLabel("O que o cidadão pede").fill("Total gasto por secretaria no ano.");
    await gestor.getByRole("button", { name: "Registrar", exact: true }).click();
    await expect(aviso(gestor, "Pedido registrado")).toBeVisible();
    await semViolacoes(gestor);
    await gestor.goto("/relatorios/defesa");
    await semViolacoes(gestor);

    const admin = await (await browser.newContext()).newPage();
    await entrar(admin, codigos.administrador!);
    await admin.goto("/administracao/lgpd");
    await semViolacoes(admin);
    await admin.goto("/administracao/api");
    await admin.getByLabel("Nome (para que serve)").fill("Painel da Controladoria");
    await admin.getByRole("button", { name: "Criar chave" }).click();
    const texto = await aviso(admin, "Copie agora").innerText();
    const chave = /frt_[A-Za-z0-9_-]+/.exec(texto)![0];
    await semViolacoes(admin);

    const ok = await request.get("/api/v1/veiculos", { headers: { authorization: `Bearer ${chave}` } });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toEqual({ pagina: 1, dados: [] });
    expect((await request.get("/api/v1/veiculos")).status()).toBe(401);
    expect((await request.get("/api/v1/veiculos", { headers: { authorization: `Bearer frt_${"x".repeat(43)}` } })).status()).toBe(401);

    await admin.goto("/administracao/exportar");
    await semViolacoes(admin);
    await admin.getByLabel("Quem recebe").fill("Pessoa Fictícia");
    await admin.getByLabel("Cargo").fill("Controladora");
    await admin.getByRole("checkbox").check();
    const baixar = admin.waitForEvent("download");
    await admin.getByRole("button", { name: "Gerar exportação" }).click();
    expect((await baixar).suggestedFilename()).toMatch(/^frotta-dados-.*\.zip$/);
  });
});
