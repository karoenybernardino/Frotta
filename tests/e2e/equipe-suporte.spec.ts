import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";
import { totp } from "./totp";

test.describe("suporte, comunicados e faturamento", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  const SENHA = "SenhaNova123";
  const sufixo = String(1000 + Math.floor(Math.random() * 9000));
  const codigoEquipe = `FRT-${sufixo}`;
  let cliente: Awaited<ReturnType<typeof criarEntidade>>;

  test.beforeAll(async () => {
    cliente = await criarEntidade("SUP", ["administrador"]);
    const conta = await cliente.banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: SENHA, email_confirm: true });
    expect(conta.error).toBeNull();
    const { error } = await cliente.banco.from("equipe").insert({
      usuario_id: conta.data.user!.id, codigo_acesso: codigoEquipe, nome: `Equipe ${sufixo}`, papel: "administrador", troca_senha_obrigatoria: false,
    });
    expect(error).toBeNull();
  });

  const entrarEquipe = async (page: Page) => {
    await page.goto("/equipe/entrar");
    await page.getByLabel("Código de acesso").fill(codigoEquipe);
    await page.getByLabel("Senha", { exact: true }).fill(SENHA);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.getByRole("button", { name: "Configurar o aplicativo" }).click();
    await page.getByLabel("Número de 6 dígitos").fill(totp(await page.getByTestId("segredo").innerText()));
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page).toHaveURL(/\/equipe\/clientes$/);
  };

  test("o cliente abre o chamado, a equipe pede acesso, o administrador autoriza e a equipe encerra", async ({ browser }) => {
    test.setTimeout(150_000);
    const doCliente = await (await browser.newContext()).newPage();
    await entrar(doCliente, cliente.codigos.administrador!);
    await doCliente.goto("/suporte");
    await expect(doCliente.getByRole("heading", { level: 1 })).toHaveText("Suporte");
    await semViolacoes(doCliente);
    await doCliente.getByLabel("Assunto").fill("Erro ao fechar o mês");
    await doCliente.getByLabel("Sobre o quê").selectOption("sim");
    await doCliente.getByLabel("O que aconteceu").fill("O fechamento de novembro não termina.");
    await doCliente.getByRole("button", { name: "Abrir chamado" }).click();
    await expect(doCliente.getByRole("heading", { level: 1 })).toContainText("SUP-");
    await expect(doCliente.getByText("O fechamento de novembro não termina.")).toBeVisible();

    const daEquipe = await (await browser.newContext()).newPage();
    await entrarEquipe(daEquipe);
    await daEquipe.goto("/equipe/suporte");
    await semViolacoes(daEquipe);
    await daEquipe.getByRole("link", { name: /Erro ao fechar o mês/ }).first().click();
    await daEquipe.getByLabel("Mensagem").fill("Vamos olhar agora.");
    await daEquipe.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(daEquipe.getByText("Enviado.")).toBeVisible();
    await daEquipe.getByLabel("Por que precisa entrar").fill("Ver o fechamento travado");
    await daEquipe.getByRole("button", { name: "Pedir autorização" }).click();
    // O formulário some e dá lugar ao pedido que espera resposta.
    await expect(daEquipe.getByText(/Pedido esperando resposta/)).toBeVisible();

    await doCliente.reload();
    await expect(doCliente.getByText("Vamos olhar agora.")).toBeVisible();
    await doCliente.getByRole("button", { name: "Autorizar" }).click();
    // O pedido respondido sai da tela, e o aviso vai junto.
    await expect(doCliente.getByRole("heading", { name: "A equipe pede acesso ao ambiente" })).toHaveCount(0);

    await daEquipe.getByLabel("O que resolveu").fill("Fechamento refeito.");
    await daEquipe.getByRole("button", { name: "Encerrar chamado" }).click();
    await expect(daEquipe.getByText("Resolvido: Fechamento refeito.")).toBeVisible();
  });

  test("a equipe envia comunicado, o cliente lê, e o faturamento registra a nota e o recebimento", async ({ browser }) => {
    test.setTimeout(150_000);
    const daEquipe = await (await browser.newContext()).newPage();
    await entrarEquipe(daEquipe);
    for (const [caminho, titulo] of [["/equipe/painel", "Painel"], ["/equipe/envios", "Envios ao SIM"], ["/equipe/comunicados", "Comunicados"], ["/equipe/faturamento", "Faturamento"]] as const) {
      await daEquipe.goto(caminho);
      await expect(daEquipe.getByRole("heading", { level: 1 })).toHaveText(titulo);
      await semViolacoes(daEquipe);
    }

    await daEquipe.goto("/equipe/comunicados");
    await daEquipe.getByLabel("Título").fill("Manutenção no sábado");
    await daEquipe.getByLabel("Tipo", { exact: true }).selectOption("manutencao");
    await daEquipe.getByLabel("Mensagem").fill("O sistema fica fora do ar no sábado cedo.");
    await daEquipe.getByRole("button", { name: "Enviar" }).click();
    await expect(daEquipe.getByText("Comunicado enviado.")).toBeVisible();

    await daEquipe.goto("/equipe/faturamento");
    await daEquipe.getByLabel("Cliente").selectOption({ index: 1 });
    await daEquipe.getByLabel("Competência").fill("2026-11");
    await daEquipe.getByLabel("Nota fiscal").fill("NF-2026-11");
    await daEquipe.getByLabel("Valor (R$)").fill("1.890,50");
    await daEquipe.getByLabel("Vencimento").fill("2030-12-10");
    await daEquipe.getByRole("button", { name: "Registrar", exact: true }).click();
    await expect(daEquipe.getByText("Fatura registrada.")).toBeVisible();
    await daEquipe.getByRole("button", { name: /Cancelar a nota NF-2026-11/ }).first().waitFor();
    await daEquipe.getByLabel("Data do recebimento").first().fill("2026-12-01");
    await daEquipe.getByRole("button", { name: /Registrar recebimento da nota NF-2026-11/ }).first().click();
    // A nota paga perde os formulários: a prova é a situação.
    await expect(daEquipe.getByRole("cell", { name: /Paga/ }).first()).toBeVisible();

    const doCliente = await (await browser.newContext()).newPage();
    await entrar(doCliente, cliente.codigos.administrador!);
    await doCliente.goto("/suporte");
    await expect(doCliente.getByText("Manutenção no sábado").first()).toBeVisible();
    await doCliente.getByRole("button", { name: "Marcar como lido" }).first().click();
    await expect(doCliente.getByRole("button", { name: "Marcar como lido" })).toHaveCount(0);
  });
});
