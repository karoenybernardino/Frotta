import { createHmac, randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { aceitar } from "./apoio";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;

test("sem sessão, a trilha manda para a tela de entrar", async ({ page }) => {
  await page.goto("/administracao/auditoria");
  await expect(page).toHaveURL(/\/entrar$/);
});

// Sobe o Supabase local no CI. No CI, faltar a chave é erro.
test.describe("trilha com banco", () => {
  test.skip(!chave && !process.env.CI, "sem Supabase local nesta máquina");
  test.describe.configure({ mode: "serial" });

  const SENHA = "SenhaNova123";
  const sufixo = String(1000 + Math.floor(Math.random() * 9000));
  const controle = `AUD-${sufixo}`;
  const operador = `OPE-${sufixo}`;

  test.beforeAll(async () => {
    const banco = createClient(url!, chave!, { auth: { persistSession: false } });
    const ok = <T extends { error: unknown }>(r: T) => {
      expect(r.error).toBeNull();
      return r;
    };
    const municipio = sufixo.slice(1);
    ok(await banco.from("municipios").upsert({ codigo: municipio, nome: "Município Fictício" }, { ignoreDuplicates: true }));
    const entidade = randomUUID();
    // Câmara e CNPJ próprios: não esbarram nos dados do login.spec.ts.
    ok(
      await banco.from("entidades").insert({
        id: entidade,
        municipio_codigo: municipio,
        tipo: "C",
        nome: "Câmara Fictícia de Teste",
        cnpj: `1111111111${sufixo}`,
        sigla: "TST",
        situacao: "ativa",
      }),
    );
    const unidade = randomUUID();
    ok(await banco.from("unidades").insert({ id: unidade, entidade_id: entidade, nome: "Gabinete" }));
    for (const [codigo, papel, unidadeId] of [
      [controle, "controle_interno", null],
      [operador, "responsavel_transporte", unidade],
    ] as const) {
      const { data } = ok(
        await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: SENHA, email_confirm: true }),
      );
      const id = data.user!.id;
      ok(
        await banco
          .from("usuarios")
          .insert({ id, entidade_id: entidade, codigo_acesso: codigo, nome: `Pessoa ${codigo}`, troca_senha_obrigatoria: false }),
      );
      ok(await banco.from("vinculos").insert({ entidade_id: entidade, usuario_id: id, unidade_id: unidadeId, papel }));
    }
  });

  const entrar = async (page: Page, codigo: string) => {
    await page.goto("/entrar");
    await page.getByLabel("Código de acesso").fill(codigo);
    await page.getByLabel("Senha", { exact: true }).fill(SENHA);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
  };

  test("controle interno filtra, vê o que mudou e não há violação do axe", async ({ page }) => {
    await entrar(page, controle);
    await expect(page).toHaveURL(/\/segundo-fator$/);
    await page.getByRole("button", { name: "Configurar o aplicativo" }).click();
    const segredo = await page.getByTestId("segredo").innerText();
    await page.getByLabel("Número de 6 dígitos").fill(totp(segredo));
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page).toHaveURL(/\/inicio$/);
    await aceitar(page);

    await page.goto("/administracao/auditoria");
    const tabela = page.getByRole("region", { name: "Registros de auditoria" });
    await page.getByLabel("Ação", { exact: true }).selectOption({ label: "Criou" });
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/acao=insert/);
    await expect(tabela.getByRole("cell", { name: "Unidade Gabinete", exact: true })).toBeVisible();

    await tabela.getByRole("button", { name: /Ver mudança: Unidade Gabinete/ }).click();
    const caixa = page.getByRole("dialog", { name: "O que mudou" });
    await expect(caixa.getByRole("cell", { name: "Gabinete", exact: true })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(caixa).toBeHidden();

    await page.getByLabel("Ação", { exact: true }).selectOption({ label: "Entrou" });
    await page.getByLabel("Nome do usuário").fill(controle);
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(tabela.getByRole("cell", { name: `Pessoa ${controle}`, exact: true })).toBeVisible();

    await page.getByLabel("Nome do usuário").fill("ninguém com este nome");
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page.getByText("Nenhum registro com esse filtro")).toBeVisible();

    for (const tema of ["claro", "escuro"]) {
      await page.addInitScript((t) => localStorage.setItem("frotta-tema", t), tema);
      await page.goto("/administracao/auditoria");
      await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  });

  test("quem não é administrador nem controle interno não abre a trilha", async ({ page }) => {
    await entrar(page, operador);
    await expect(page).toHaveURL(/\/inicio$/);
    await aceitar(page);
    await page.goto("/administracao/auditoria");
    await expect(page).toHaveURL(/\/inicio$/);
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
