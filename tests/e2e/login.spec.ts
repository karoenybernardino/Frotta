import { createHmac, randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { aceitar } from "./apoio";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;

test("a tela de entrar não tem violação do axe nos dois modos", async ({ page }) => {
  for (const tema of ["claro", "escuro"]) {
    await page.addInitScript((t) => localStorage.setItem("frotta-tema", t), tema);
    await page.goto("/entrar");
    await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("sem sessão, o sistema manda para a tela de entrar", async ({ page }) => {
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/entrar$/);
});

// Os fluxos com banco sobem o Supabase local no CI. No CI, faltar a chave é erro.
test.describe("com banco", () => {
  test.skip(!chave && !process.env.CI, "sem Supabase local nesta máquina");
  test.describe.configure({ mode: "serial" });

  const PROVISORIA = "Provisoria123";
  const NOVA = "SenhaNova123";
  const ERRO = /Não foi possível entrar/;
  // Sufixo novo a cada execução, para a repetição do CI não esbarrar em dado antigo.
  const sufixo = String(1000 + Math.floor(Math.random() * 9000));
  const operador = `TST-${sufixo}`;
  const admin = `ADM-${sufixo}`;
  const alvo = `ALV-${sufixo}`;

  test.beforeAll(async () => {
    const banco = createClient(url!, chave!, { auth: { persistSession: false } });
    const ok = <T extends { error: unknown }>(r: T) => {
      expect(r.error).toBeNull();
      return r;
    };
    const municipio = sufixo.slice(1);
    ok(await banco.from("municipios").upsert({ codigo: municipio, nome: "Município Fictício" }, { ignoreDuplicates: true }));
    const entidade = randomUUID();
    ok(
      await banco.from("entidades").insert({
        id: entidade,
        municipio_codigo: municipio,
        tipo: "P",
        nome: "Prefeitura Fictícia de Teste",
        cnpj: `0000000000${sufixo}`,
        sigla: "TST",
        situacao: "ativa",
      }),
    );
    const unidade = randomUUID();
    ok(await banco.from("unidades").insert({ id: unidade, entidade_id: entidade, nome: "Saúde" }));
    for (const [codigo, papel, unidadeId] of [
      [operador, "responsavel_transporte", unidade],
      [admin, "administrador", null],
      [alvo, "responsavel_transporte", unidade],
    ] as const) {
      const { data } = ok(
        await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: PROVISORIA, email_confirm: true }),
      );
      const id = data.user!.id;
      ok(await banco.from("usuarios").insert({ id, entidade_id: entidade, codigo_acesso: codigo, nome: `Pessoa ${codigo}` }));
      ok(await banco.from("vinculos").insert({ entidade_id: entidade, usuario_id: id, unidade_id: unidadeId, papel }));
    }
  });

  const entrar = async (page: Page, codigo: string, senha: string) => {
    await page.goto("/entrar");
    await page.getByLabel("Código de acesso").fill(codigo);
    await page.getByLabel("Senha", { exact: true }).fill(senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
  };

  const criarSenha = async (page: Page) => {
    await expect(page).toHaveURL(/\/nova-senha$/);
    await page.getByLabel("Senha nova", { exact: true }).fill(NOVA);
    await page.getByLabel("Repita a senha", { exact: true }).fill(NOVA);
    await page.getByRole("button", { name: "Salvar senha" }).click();
    await expect(page).toHaveURL(/\/inicio$/);
    await aceitar(page);
  };

  test("senha provisória: troca, entra, vê a entidade e sai", async ({ page }) => {
    await entrar(page, operador.toLowerCase(), PROVISORIA);
    await criarSenha(page);
    await expect(page.getByText("Prefeitura Fictícia de Teste").first()).toBeAttached();
    await page.getByRole("button", { name: new RegExp(operador) }).click();
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/entrar$/);
    await page.goto("/inicio");
    await expect(page).toHaveURL(/\/entrar$/);
  });

  test("administrador só entra depois do segundo fator", async ({ page }) => {
    await entrar(page, admin, PROVISORIA);
    await expect(page).toHaveURL(/\/segundo-fator$/);
    await page.goto("/inicio");
    await expect(page).toHaveURL(/\/segundo-fator$/);
    await page.getByRole("button", { name: "Configurar o aplicativo" }).click();
    const segredo = await page.getByTestId("segredo").innerText();
    await page.getByLabel("Número de 6 dígitos").fill(totp(segredo));
    await page.getByRole("button", { name: "Confirmar" }).click();
    await criarSenha(page);

    // O administrador cadastra alguém, e a pessoa entra com a senha provisória.
    await page.goto("/administracao/usuarios/novo");
    await page.getByLabel("Nome", { exact: true }).fill("Pessoa Nova");
    await page.getByLabel("CPF", { exact: true }).fill("111.111.111-11");
    await page.getByLabel("Perfil").selectOption("responsavel_transporte");
    await page.getByLabel("Unidade").selectOption({ label: "Saúde" });
    await page.getByRole("button", { name: "Criar usuário" }).click();
    const aviso = await page.getByRole("status").innerText();
    const codigo = aviso.match(/Código de acesso: (\S+)/)![1]!;
    const senha = aviso.match(/Senha provisória: (\S+)/)![1]!;
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    for (const caminho of ["/administracao", "/administracao/usuarios", "/administracao/unidades", "/administracao/auditoria"]) {
      await page.goto(caminho);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
    await page.context().clearCookies();
    await entrar(page, codigo, senha);
    await expect(page).toHaveURL(/\/nova-senha$/);
  });

  test("senha errada cinco vezes trava o código, com a mesma mensagem", async ({ page }) => {
    for (let i = 0; i < 5; i++) {
      await entrar(page, alvo, "Errada12345");
      await expect(page.getByRole("alert").filter({ hasText: ERRO })).toBeVisible();
    }
    await entrar(page, alvo, PROVISORIA);
    await expect(page.getByRole("alert").filter({ hasText: ERRO })).toBeVisible();
    await expect(page).toHaveURL(/\/entrar$/);
  });
});

// TOTP (RFC 6238) com o segredo em base32 que o Supabase entrega.
function totp(segredo: string) {
  const bits = [...segredo.replace(/[\s=]/g, "")].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const chaveBytes = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const h = createHmac("sha1", chaveBytes).update(contador).digest();
  const inicio = h.at(-1)! & 0xf;
  return String((h.readUInt32BE(inicio) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
