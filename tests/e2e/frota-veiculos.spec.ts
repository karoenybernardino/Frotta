import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("veículos", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("VEI", ["gestor_geral"]));
  });

  test("gestor cadastra, anexa o CRLV e emite a ficha", async ({ page }) => {
    await entrar(page, codigos.gestor_geral!);
    await page.goto("/veiculos/novo");
    await semViolacoes(page);

    await page.getByLabel("RENAVAM", { exact: true }).fill("01234567890");
    await page.getByLabel("Placa", { exact: true }).fill("abc1d23");
    await page.getByLabel("Chassi", { exact: true }).fill("9BWZZZ377VT004251");
    await page.getByLabel("Marca", { exact: true }).fill("Marca Fictícia");
    await page.getByLabel("Modelo e versão", { exact: true }).fill("Modelo Fictício");
    await page.getByLabel("Cor", { exact: true }).fill("Branca");
    await page.getByLabel("Ano de fabricação", { exact: true }).fill("2024");
    await page.getByLabel("Ano do modelo", { exact: true }).fill("2025");
    await page.getByLabel("Número do documento", { exact: true }).fill("00.000.000/0001-91");
    await page.getByLabel("Nome do proprietário", { exact: true }).fill("Município Fictício");
    await page.getByLabel("Cidade de emplacamento", { exact: true }).fill("Cidade Fictícia");
    await page.getByLabel("UF", { exact: true }).fill("CE");
    await page.getByLabel("Entrou na frota em", { exact: true }).fill("2026-03-02");
    await page.getByLabel("Hodômetro no cadastro (km)", { exact: true }).fill("10");
    await page.getByRole("button", { name: "Salvar veículo" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Marca Fictícia Modelo Fictício");
    await semViolacoes(page);

    await page.getByRole("link", { name: "Documentos e fotos" }).click();
    await page
      .getByLabel("CRLV", { exact: true })
      .setInputFiles({ name: "crlv-ficticio.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
    await expect(page.getByRole("link", { name: "crlv-ficticio.pdf" })).toBeVisible();
    await page.getByRole("button", { name: "Gerar PDF" }).click();
    await expect(aviso(page, "PDF gerado.")).toBeVisible();

    await page.goto("/veiculos?busca=abc1d23");
    await expect(page.getByRole("link", { name: "ABC1D23" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Falta a destinação" })).toBeVisible();
    await semViolacoes(page);
  });
});
