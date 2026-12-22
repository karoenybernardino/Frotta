import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("política de privacidade", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");

  test("abre sem login; com o encarregado passa a valer e pede ciência uma vez", async ({ page, browser }) => {
    test.setTimeout(150_000);
    const { banco, entidade, codigos } = await criarEntidade("PRV", ["administrador"]);
    const { data } = await banco.from("entidades").select("cnpj").eq("id", entidade).single();

    await page.goto("/privacidade");
    await expect(page.getByRole("note")).toContainText("Rascunho, ainda não vigente");
    await semViolacoes(page);
    await page.goto(`/privacidade/${data!.cnpj}`);
    await expect(page.getByRole("note")).toContainText("Rascunho");

    const admin = await (await browser.newContext()).newPage();
    await entrar(admin, codigos.administrador!);
    await admin.goto("/administracao/lgpd");
    await admin.getByLabel("Nome do encarregado").fill("Pessoa Fictícia");
    await admin.getByLabel("E-mail do encarregado").fill("dpo@exemplo.test");
    await admin.getByLabel("Telefone do encarregado").fill("88 3000-0000");
    await admin.getByRole("button", { name: "Salvar encarregado" }).click();

    await expect(admin.getByRole("button", { name: "Estou ciente" })).toBeVisible();
    await semViolacoes(admin);
    await admin.getByRole("button", { name: "Estou ciente" }).click();
    await expect(admin.getByRole("heading", { level: 1 })).toHaveText("LGPD");
    await admin.reload();
    await expect(admin.getByRole("button", { name: "Estou ciente" })).toHaveCount(0);

    await page.goto(`/privacidade/${data!.cnpj}`);
    await expect(page.getByRole("note")).toHaveCount(0);
    await expect(page.getByText("dpo@exemplo.test").first()).toBeVisible();
    await semViolacoes(page);
  });
});
