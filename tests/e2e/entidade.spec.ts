import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { aceitar } from "./apoio";
import { totp } from "./totp";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.describe("dados da entidade", () => {
  test.skip(!chave && !process.env.CI, "sem Supabase local nesta máquina");

  const PROVISORIA = "Provisoria123";
  const NOVA = "SenhaNova123";
  const sufixo = String(1000 + Math.floor(Math.random() * 9000));
  const admin = `ENT-${sufixo}`;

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
        tipo: "C",
        nome: "Câmara Fictícia de Teste",
        cnpj: `2000000000${sufixo}`,
        sigla: "ENT",
        situacao: "ativa",
      }),
    );
    const { data } = ok(
      await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: PROVISORIA, email_confirm: true }),
    );
    const id = data.user!.id;
    ok(await banco.from("usuarios").insert({ id, entidade_id: entidade, codigo_acesso: admin, nome: `Pessoa ${admin}` }));
    ok(await banco.from("vinculos").insert({ entidade_id: entidade, usuario_id: id, unidade_id: null, papel: "administrador" }));
  });

  test("brasão, timbrado, anexos e histórico", async ({ page, browser }) => {
    await page.goto("/entrar");
    await page.getByLabel("Código de acesso").fill(admin);
    await page.getByLabel("Senha", { exact: true }).fill(PROVISORIA);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.getByRole("button", { name: "Configurar o aplicativo" }).click();
    await page.getByLabel("Número de 6 dígitos").fill(totp(await page.getByTestId("segredo").innerText()));
    await page.getByRole("button", { name: "Confirmar" }).click();
    await page.getByLabel("Senha nova", { exact: true }).fill(NOVA);
    await page.getByLabel("Repita a senha", { exact: true }).fill(NOVA);
    await page.getByRole("button", { name: "Salvar senha" }).click();
    await expect(page).toHaveURL(/\/inicio$/);
    await aceitar(page);

    await page.goto("/administracao/entidade");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dados da entidade");

    // Nome de PNG, conteúdo de SVG: o servidor lê o conteúdo e recusa.
    const brasao = page.getByLabel("Brasão", { exact: true });
    await brasao.setInputFiles({ name: "falso.png", mimeType: "image/png", buffer: Buffer.from("<svg onload=alert(1)>") });
    await expect(page.getByRole("alert").filter({ hasText: "Envie uma imagem PNG ou JPG." })).toBeVisible();
    await brasao.setInputFiles({ name: "brasao.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByRole("img", { name: "Brasão" })).toBeVisible();
    const endereco = await page.getByRole("img", { name: "Brasão" }).getAttribute("src");

    for (const [rotulo, valor] of [
      ["Código da entidade no SIM", "2043"],
      ["Nome do responsável", "Pessoa Fictícia"],
      ["Cargo", "Presidente"],
      ["CPF", "111.111.111-11"],
      ["E-mail", "gabinete@exemplo.test"],
      ["Telefone", "(88) 3500-1200"],
      ["Portaria de designação (número)", "045/2026"],
      ["Data da portaria", "2026-01-05"],
      ["Secretaria ou setor (segunda linha)", "Mesa Diretora"],
      ["Rodapé: endereço e contatos", "Rua Fictícia, 1"],
    ] as const) {
      await page.getByLabel(rotulo, { exact: true }).fill(valor);
    }
    await page.getByRole("button", { name: "Salvar dados" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Dados salvos." })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("CPF", { exact: true })).toHaveValue("11111111111");

    await page
      .getByLabel("Outro anexo", { exact: true })
      .setInputFiles({ name: "oficio-ficticio.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
    await page.getByLabel("Remover oficio-ficticio.pdf").click();
    await page.getByLabel("Motivo").filter({ visible: true }).fill("arquivo errado");
    await page.getByRole("button", { name: "Confirmar remoção" }).filter({ visible: true }).click();
    await expect(page.getByRole("link", { name: "oficio-ficticio.pdf" })).toHaveCount(0);
    await expect(page.getByRole("listitem").filter({ hasText: "Alterou · Anexo" }).first()).toBeVisible();

    // O PDF sai no timbrado, com o brasão, e baixa pelo site.
    await page.getByRole("button", { name: "Gerar PDF de teste" }).click();
    await expect(page.getByRole("status").filter({ hasText: "PDF gerado." })).toBeVisible();
    const pdf = await page.getByRole("link", { name: /ENT-\d{4}-000001 · versão 1/ }).getAttribute("href");
    const baixado = await page.request.get(new URL(pdf!, page.url()).href);
    expect(baixado.headers()["content-type"]).toBe("application/pdf");
    expect((await baixado.body()).subarray(0, 5).toString()).toBe("%PDF-");

    for (const tema of ["claro", "escuro"]) {
      await page.evaluate((t) => localStorage.setItem("frotta-tema", t), tema);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }

    // Sem sessão, o arquivo não sai.
    const fora = await browser.newContext();
    const resposta = await fora.request.get(new URL(endereco!, page.url()).href, { maxRedirects: 0 });
    expect(resposta.status()).toBe(307);
    await fora.close();
  });
});
