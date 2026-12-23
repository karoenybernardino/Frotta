import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes, tecladoEZoom } from "./apoio";

test.describe("portal da transparência", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");

  test("desligado sai do ar; ligado mostra a frota, baixa os dados e recebe pedido", async ({ browser, page }) => {
    test.setTimeout(180_000);
    const { banco, entidade, codigos } = await criarEntidade("PTL", ["prefeito"]);
    const { data } = await banco.from("entidades").select("cnpj").eq("id", entidade).single();
    const base = `/transparencia/${data!.cnpj}`;

    await page.goto(base);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Portal fora do ar");
    expect((await page.request.get(`${base}/dados/veiculos`)).status()).toBe(404);

    // Só o prefeito liga, pela tela (T08).
    const prefeito = await (await browser.newContext()).newPage();
    await entrar(prefeito, codigos.prefeito!, false);
    await prefeito.getByLabel("Motivo").fill("Publicar a frota");
    await prefeito.getByRole("button", { name: "Ligar o portal" }).click();
    await expect(prefeito.getByRole("link", { name: "Ver a página pública" })).toHaveAttribute("href", base);
    for (const [rota, titulo] of [["", "Veículos da frota"], ["/gastos", "Gastos da frota"], ["/contratos", "Contratos da frota"], ["/informacao", "Pedir informação e ajuda"]]) {
      await page.goto(base + rota);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titulo!);
      await semViolacoes(page);
      await tecladoEZoom(page);
      await expect(page.getByRole("link", { name: "PNCP" }).first()).toHaveAttribute("href", "https://pncp.gov.br");
    }
    await page.getByRole("link", { name: "Acessibilidade" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Acessibilidade");
    await semViolacoes(page);
    await page.goto(base + "/informacao");

    for (const [formato, comeco] of [["json", "{"], ["csv", ""], ["ods", "PK"], ["pdf", "%PDF"]]) {
      const r = await page.request.get(`${base}/dados/veiculos?formato=${formato}`);
      expect(r.status(), formato).toBe(200);
      expect((await r.body()).toString("latin1").startsWith(comeco!)).toBe(true);
    }

    await page.getByLabel("Seu nome").fill("Cidadão Fictício");
    await page.getByLabel("CPF ou CNPJ").fill("000.000.001-91");
    await page.getByLabel("E-mail para a resposta").fill("cidadao@exemplo.test");
    await page.getByLabel("O que você quer saber").fill("Quanto foi gasto com combustível neste ano?");
    await page.getByRole("button", { name: "Enviar pedido" }).click();
    await expect(page.getByText(/Pedido registrado: protocolo LAI-\d{4}-0001/)).toBeVisible();
  });
});
