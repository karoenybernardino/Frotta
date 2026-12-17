import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("caixa de entrada e assinatura", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("CAI", ["gestor_geral", "administrador"]));
  });

  test("o pedido segue do gestor para o administrador, que devolve e conclui com comentário", async ({ browser }) => {
    const gestor = await (await browser.newContext()).newPage();
    await entrar(gestor, codigos.gestor_geral!);
    await gestor.goto("/caixa/novo");
    await gestor.getByLabel("Tipo", { exact: true }).selectOption("servico");
    await gestor.getByLabel("Para", { exact: true }).selectOption({ label: "Pessoa administrador" });
    await gestor.getByLabel("Assunto").fill("Conserto da van da Saúde");
    await gestor.getByLabel("Detalhes").fill("A van está sem freio e precisa de conserto.");
    await gestor.getByRole("button", { name: "Enviar" }).click();
    await expect(gestor.getByRole("heading", { level: 1 })).toHaveText(/Pedido 0001\//);
    await expect(gestor.getByRole("heading", { name: "O que fazer" })).toHaveCount(0);
    await semViolacoes(gestor);

    const admin = await (await browser.newContext()).newPage();
    await entrar(admin, codigos.administrador!);
    await admin.goto("/caixa");
    await admin.getByRole("link", { name: /0001\// }).click();
    await admin.getByLabel("Ação").selectOption("devolver");
    await admin.getByRole("button", { name: "Registrar" }).click();
    await expect(admin.getByRole("alert").filter({ hasText: "Escreva um comentário" })).toHaveText("Escreva um comentário (pelo menos 5 letras).");
    await admin.getByLabel("Comentário").fill("Falta o orçamento.");
    await admin.getByRole("button", { name: "Registrar" }).click();
    await expect(admin.getByRole("status").filter({ hasText: "Registrado." })).toBeVisible();
    // Devolvido, o pedido já não está com o administrador: a caixa dele esvazia.
    await admin.goto("/caixa");
    await expect(admin.getByText("Nada por aqui.")).toBeVisible();

    await gestor.goto("/caixa");
    await gestor.getByRole("link", { name: /0001\// }).click();
    await expect(gestor.getByText("Falta o orçamento.")).toBeVisible();
    await gestor.getByLabel("Ação").selectOption("concluir");
    await gestor.getByLabel("Comentário").fill("Orçamento anexado e conserto feito.");
    await gestor.getByRole("button", { name: "Registrar" }).click();
    await expect(gestor.getByRole("status").filter({ hasText: "Registrado." })).toBeVisible();
    await expect(gestor.getByText("Concluído").first()).toBeVisible();
  });

  test("a conferência pública explica código inválido e código que não existe", async ({ page }) => {
    await page.goto("/conferir");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Conferir assinatura");
    await semViolacoes(page);
    await page.getByLabel("Código do documento").fill("123");
    await page.getByRole("button", { name: "Conferir" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "O código tem 12" })).toContainText("O código tem 12 letras e números");
    await page.getByLabel("Código do documento").fill("0000-0000-0000");
    await page.getByRole("button", { name: "Conferir" }).click();
    await expect(page.getByRole("status")).toContainText("Nenhum documento tem este código.");
  });

  test("a tela de assinaturas abre vazia para quem não tem nada a assinar", async ({ page }) => {
    await entrar(page, codigos.gestor_geral!);
    await page.goto("/assinaturas");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Assinaturas");
    await expect(page.getByText("Nada por aqui.").first()).toBeVisible();
    await semViolacoes(page);
  });
});
