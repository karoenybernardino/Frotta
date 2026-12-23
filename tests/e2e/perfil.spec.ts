import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

import { aceitar } from "./apoio";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;

// IP próprio: as senhas erradas daqui não contam na trava dos outros testes.
const octeto = () => Math.floor(Math.random() * 250) + 1;
test.use({ extraHTTPHeaders: { "x-real-ip": `10.${octeto()}.${octeto()}.${octeto()}` } });

test("sem sessão, Meu perfil manda para a tela de entrar", async ({ page }) => {
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/entrar$/);
});

test.describe("com banco", () => {
  test.skip(!chave && !process.env.CI, "sem Supabase local nesta máquina");
  test.describe.configure({ mode: "serial" });

  const ATUAL = "SenhaAtual123";
  const NOVA = "SenhaNova456";
  const sufixo = String(1000 + Math.floor(Math.random() * 9000));
  const pessoa = `PRF-${sufixo}`;
  const travada = `PRT-${sufixo}`;

  test.beforeAll(async () => {
    const banco = createClient(url!, chave!, { auth: { persistSession: false } });
    const ok = <T extends { error: unknown }>(r: T) => {
      expect(r.error).toBeNull();
      return r;
    };
    const municipio = sufixo.slice(1);
    ok(await banco.from("municipios").upsert({ codigo: municipio, nome: "Município Fictício" }, { ignoreDuplicates: true }));
    const entidade = randomUUID();
    // Câmara e CNPJ com outro começo: não esbarra na entidade do login.spec.
    ok(
      await banco.from("entidades").insert({
        id: entidade,
        municipio_codigo: municipio,
        tipo: "C",
        nome: "Câmara Fictícia de Teste",
        cnpj: `1000000000${sufixo}`,
        sigla: "PRF",
        situacao: "ativa",
      }),
    );
    const unidade = randomUUID();
    ok(await banco.from("unidades").insert({ id: unidade, entidade_id: entidade, nome: "Administração" }));
    for (const codigo of [pessoa, travada]) {
      const { data } = ok(
        await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: ATUAL, email_confirm: true }),
      );
      const id = data.user!.id;
      ok(
        await banco.from("usuarios").insert({ id, entidade_id: entidade, codigo_acesso: codigo, nome: `Pessoa ${codigo}`, troca_senha_obrigatoria: false }),
      );
      ok(await banco.from("vinculos").insert({ entidade_id: entidade, usuario_id: id, unidade_id: unidade, papel: "responsavel_transporte" }));
    }
  });

  const entrar = async (page: Page, codigo: string, senha: string) => {
    await page.goto("/entrar");
    await page.getByLabel("Código de acesso").fill(codigo);
    await page.getByLabel("Senha", { exact: true }).fill(senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
  };

  const trocar = async (page: Page, atual: string) => {
    await page.getByLabel("Senha atual", { exact: true }).fill(atual);
    await page.getByLabel("Senha nova", { exact: true }).fill(NOVA);
    await page.getByLabel("Repita a senha nova", { exact: true }).fill(NOVA);
    await page.getByRole("button", { name: "Trocar senha" }).click();
  };

  test("vê os dados, troca a senha e derruba a outra sessão", async ({ page, browser }) => {
    const outro = await (await browser.newContext()).newPage();
    await entrar(outro, pessoa, ATUAL);
    await expect(outro).toHaveURL(/\/inicio$/);
    await aceitar(outro);

    await entrar(page, pessoa, ATUAL);
    await expect(page).toHaveURL(/\/inicio$/);
    await page.getByRole("button", { name: new RegExp(pessoa) }).click();
    await page.getByRole("link", { name: "Meu perfil" }).click();
    await expect(page).toHaveURL(/\/perfil$/);
    await expect(page.getByLabel("Código de acesso")).toHaveValue(pessoa);
    await expect(page.getByLabel("Código de acesso")).toBeDisabled();
    await expect(page.getByLabel("Perfil")).toHaveValue("Responsável pelo transporte");
    await expect(page.getByText("Desligado")).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await trocar(page, "Errada12345");
    await expect(page.getByRole("alert").filter({ hasText: "A senha atual não confere" })).toBeVisible();
    await trocar(page, ATUAL);
    await expect(page.getByRole("status").filter({ hasText: "Senha trocada" })).toBeVisible();

    // Esta sessão continua; a outra caiu.
    await page.reload();
    await expect(page).toHaveURL(/\/perfil$/);
    await outro.goto("/perfil");
    await expect(outro).toHaveURL(/\/entrar$/);
    await entrar(outro, pessoa, NOVA);
    await expect(outro).toHaveURL(/\/inicio$/);
  });

  test("cinco senhas atuais erradas travam, mesmo com a certa depois", async ({ page }) => {
    await entrar(page, travada, ATUAL);
    await expect(page).toHaveURL(/\/inicio$/);
    await aceitar(page);
    await page.goto("/perfil");
    for (let i = 0; i < 5; i++) {
      await trocar(page, "Errada12345");
      await expect(page.getByRole("button", { name: "Trocar senha" })).toBeEnabled();
      await expect(page.getByRole("alert").filter({ hasText: "A senha atual não confere" })).toBeVisible();
    }
    await trocar(page, ATUAL);
    await expect(page.getByRole("alert").filter({ hasText: "Muitas tentativas" })).toBeVisible();
  });
});
