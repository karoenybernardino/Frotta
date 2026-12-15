import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

// A mesma planilha fictícia dos testes de unidade, com as datas do exercício de 2026.
const planilha = readFileSync("src/lib/frota/__fixtures__/frota-ficticia.csv");

test.describe("importação da frota", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("IMP", ["administrador", "gestor_geral"]));
  });

  test("importa, dá uma baixa e baixa o zip sem erro", async ({ page, browser }) => {
    test.setTimeout(120_000);
    const outro = await browser.newContext();
    const admin = await outro.newPage();
    await entrar(admin, codigos.administrador!);
    await admin.goto("/administracao/orgaos?ano=2026");
    await admin.getByLabel("Código do órgão").fill("10");
    await admin.getByLabel("Nome do órgão").fill("Saúde Fictícia");
    await admin.getByRole("button", { name: "Salvar órgão" }).click();
    await expect(aviso(admin, "Órgão salvo.")).toBeVisible();
    await admin.getByLabel("Órgão", { exact: true }).selectOption({ label: "10 · Saúde Fictícia" });
    await admin.getByLabel("Código da unidade").fill("1001");
    await admin.getByLabel("Nome da unidade").fill("Hospital Fictício");
    await admin.getByRole("button", { name: "Salvar unidade" }).click();
    await expect(admin.getByRole("cell", { name: "Hospital Fictício" })).toBeVisible();
    await outro.close();

    await entrar(page, codigos.gestor_geral!);
    await page.goto("/veiculos/importar");
    await semViolacoes(page);
    await page.getByLabel("Planilha (.xlsx ou CSV)").setInputFiles({ name: "frota.csv", mimeType: "text/csv", buffer: planilha });
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(aviso(page, "4 veículos conferidos.")).toBeVisible();
    await page.getByLabel("O que fazer").selectOption("importar");
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(aviso(page, "4 veículos importados.")).toBeVisible();

    const resposta = await page.request.get("/veiculos/sim?mes=202603");
    expect(resposta.status(), await resposta.text()).toBe(200);
    expect(resposta.headers()["content-type"]).toBe("application/zip");

    await page.goto("/veiculos?busca=ABC1D23");
    await page.getByRole("link", { name: "ABC1D23" }).click();
    await page.getByRole("link", { name: "Editar" }).waitFor();
    const veiculo = new URL(page.url()).pathname;
    await page.goto(`${veiculo}/baixa`);
    await page.getByLabel("Motivo").selectOption("5");
    await page.getByLabel("Data da baixa").fill("2026-03-20");
    await page.getByLabel("Hodômetro na baixa (km)").fill("90");
    await page.getByRole("button", { name: "Conferir baixa" }).click();
    await page.getByRole("button", { name: "Dar baixa" }).click();
    await expect(page.getByText("Alienação (leilão, venda, doação), 90 km.")).toBeVisible();

    const comBaixa = await page.request.get("/veiculos/sim?mes=202603");
    expect(comBaixa.status(), await comBaixa.text()).toBe(200);
    expect(comBaixa.headers()["content-type"]).toBe("application/zip");
  });
});
