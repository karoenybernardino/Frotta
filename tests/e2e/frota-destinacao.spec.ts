import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, criarMaquina, entrar, semBanco, semViolacoes } from "./apoio";

const ANO = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));

test.describe("destinação, baixa e virada", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("DES", ["administrador", "gestor_geral"]));
  });

  test("destina, vira o ano, baixa com nova destinação e gera o termo", async ({ page, browser }) => {
    test.setTimeout(120_000);
    const outro = await browser.newContext();
    const admin = await outro.newPage();
    await entrar(admin, codigos.administrador!);
    for (const ano of [ANO - 1, ANO]) {
      await admin.goto(`/administracao/orgaos?ano=${ano}`);
      await admin.getByLabel("Código do órgão").fill("10");
      await admin.getByLabel("Nome do órgão").fill("Saúde Fictícia");
      await admin.getByRole("button", { name: "Salvar órgão" }).click();
      await expect(aviso(admin, "Órgão salvo.")).toBeVisible();
      for (const [codigo, nome] of [["1001", "Hospital Fictício"], ["1002", "Posto Fictício"]] as const) {
        await admin.getByLabel("Órgão", { exact: true }).selectOption({ label: "10 · Saúde Fictícia" });
        await admin.getByLabel("Código da unidade").fill(codigo);
        await admin.getByLabel("Nome da unidade").fill(nome);
        await admin.getByRole("button", { name: "Salvar unidade" }).click();
        await expect(admin.getByRole("cell", { name: nome })).toBeVisible();
      }
    }
    await outro.close();

    await entrar(page, codigos.gestor_geral!);
    await criarMaquina(page, "Novo", "P");
    await criarMaquina(page, "Antigo", "P");

    const destinar = async (modelo: string, unidade: string, data: string, km: string) => {
      await page.goto("/destinacao");
      await page.getByLabel("Veículo", { exact: true }).selectOption({ label: `Sem placa · Marca ${modelo}` });
      await page.getByLabel("Órgão e unidade orçamentária").selectOption({ label: unidade });
      await page.getByLabel("Data de inclusão").fill(data);
      await page.getByLabel("Finalidade", { exact: true }).selectOption("2");
      await page.getByLabel("Hodômetro na inclusão (km)").fill(km);
      await page.getByRole("button", { name: "Salvar destinação" }).click();
      await expect(aviso(page, "Destinação salva.")).toBeVisible();
    };
    await destinar("Antigo", `10.1001 Hospital Fictício (${ANO - 1})`, `${ANO - 1}-02-01`, "10");

    await page.goto("/destinacao/virada");
    await page.getByLabel("Hodômetro de Antigo em 31/12").fill("500");
    await page.getByRole("button", { name: `Gerar destinações de ${ANO}` }).click();
    await expect(aviso(page, "1 destinações geradas.")).toBeVisible();
    await semViolacoes(page);

    await destinar("Novo", `10.1001 Hospital Fictício (${ANO})`, `${ANO}-01-05`, "10");
    await semViolacoes(page);

    await page.getByRole("row", { name: /Marca Novo/ }).getByRole("link", { name: "Dar baixa" }).click();
    await page.getByLabel("Motivo").selectOption("2");
    await page.getByLabel("Data da baixa").fill(`${ANO}-01-10`);
    await page.getByLabel("Hodômetro na baixa (km)").fill("90");
    await page.getByLabel("Nova unidade (mudança de unidade)").selectOption({ label: "10.1002 Posto Fictício" });
    await page.getByRole("button", { name: "Conferir baixa" }).click();
    await semViolacoes(page);
    await page.getByRole("button", { name: "Dar baixa" }).click();
    await expect(page.getByText("Mudança de unidade, 90 km.")).toBeVisible();
    const termo = page.url();
    await page.getByRole("link", { name: "Ver veículo" }).click();
    await expect(page.getByText(/Baixa em .*Mudança de unidade/)).toBeVisible();
    await page.goto(termo);

    await page.getByRole("button", { name: "Gerar PDF" }).last().click();
    await expect(aviso(page, "PDF gerado.")).toBeVisible();
    await semViolacoes(page);

    // Máquina não vai ao SIM: o pacote do mês sai vazio.
    const resposta = await page.request.get(`/veiculos/sim?mes=${ANO}01`);
    expect(resposta.status()).toBe(200);
    expect(await resposta.text()).toContain("Não há registros");
  });
});
