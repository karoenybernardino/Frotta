import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("órgãos e fornecedores", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("APO", ["administrador", "gestor_geral"]));
  });

  test("administrador monta a estrutura e muda uma regra", async ({ page }) => {
    await entrar(page, codigos.administrador!);
    await page.goto("/administracao/orgaos");

    await page.getByLabel("Código do órgão").fill("10");
    await page.getByLabel("Nome do órgão").fill("Secretaria de Saúde Fictícia");
    await page.getByRole("button", { name: "Salvar órgão" }).click();
    await expect(aviso(page, "Órgão salvo.")).toBeVisible();

    await page.getByLabel("Órgão", { exact: true }).selectOption({ label: "10 · Secretaria de Saúde Fictícia" });
    await page.getByLabel("Código da unidade").fill("1001");
    await page.getByLabel("Nome da unidade").fill("Hospital Fictício");
    await page.getByRole("button", { name: "Salvar unidade" }).click();
    await expect(page.getByRole("cell", { name: "Hospital Fictício" })).toBeVisible();
    await semViolacoes(page);

    await page.goto("/administracao/regras");
    await page.getByLabel("CNH vencendo").fill("2");
    await page.getByRole("button", { name: "Salvar regras" }).click();
    await expect(aviso(page, "Regras salvas.")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("CNH vencendo")).toHaveValue("2");
    await semViolacoes(page);
  });

  test("gestor cadastra fornecedor, contrato, aditivo, anexo e ficha", async ({ page }) => {
    await entrar(page, codigos.gestor_geral!);
    await page.goto("/fornecedores/novo");
    await page.getByLabel("Nome", { exact: true }).fill("Posto Fictício");
    await page.getByLabel("Número do documento").fill("00.000.000/0001-91");
    await page.getByRole("button", { name: "Salvar fornecedor" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Posto Fictício");

    await page.getByText("Novo contrato").click();
    await page.getByLabel("Número do contrato").fill("014/2026");
    await page.getByLabel("Vigência começa").fill("2026-03-01");
    await page.getByLabel("Vigência termina").fill("2027-02-28");
    await page.getByLabel("Preço: Diesel (litro)").fill("6,129");
    await page.getByRole("button", { name: "Salvar contrato" }).click();
    await expect(page.getByText("Diesel (litro): R$ 6,129")).toBeVisible();

    await page.getByLabel("Registrar aditivo do contrato 014/2026").click();
    await page.getByLabel("Número do aditivo").fill("01/2026");
    await page.getByLabel("Nova data de término").fill("2027-06-30");
    await page.getByLabel("Justificativa").fill("Prorrogação fictícia para o teste.");
    await page.getByRole("button", { name: "Salvar aditivo" }).click();
    await expect(page.getByText("vigência até 30/06/2027")).toBeVisible();

    await page
      .getByLabel("Contrato", { exact: true })
      .setInputFiles({ name: "contrato-ficticio.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
    await expect(page.getByRole("link", { name: "contrato-ficticio.pdf" })).toBeVisible();

    await page.getByRole("button", { name: "Gerar PDF" }).click();
    await expect(aviso(page, "PDF gerado.")).toBeVisible();
    await expect(page.getByRole("link", { name: /APO-\d{4}-000001 · versão 1/ })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Contrato 014/2026" }).first()).toBeVisible();
    await semViolacoes(page);

    await page.goto("/fornecedores");
    await expect(page.getByRole("link", { name: "Posto Fictício" })).toBeVisible();
    await semViolacoes(page);
  });
});
