import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

import { aceitar } from "./apoio";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;

test("a entrada da equipe não tem violação do axe, e a área exige sessão", async ({ page }) => {
  await page.goto("/equipe/entrar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entrar na área da equipe FROTTA");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto("/equipe/clientes");
  await expect(page).toHaveURL(/\/entrar$/);
});

// Sobe o Supabase local no CI. No CI, faltar a chave é erro.
test.describe("equipe com banco", () => {
  test.skip(!chave && !process.env.CI, "sem Supabase local nesta máquina");

  const SENHA = "SenhaNova123";
  const sufixo = String(1000 + Math.floor(Math.random() * 9000));
  const codigoEquipe = `FRT-${sufixo}`;
  const nomeCliente = `Prefeitura Fictícia ${sufixo}`;
  const nomeAdmin = `Administradora Fictícia ${sufixo}`;

  test.beforeAll(async () => {
    const banco = createClient(url!, chave!, { auth: { persistSession: false } });
    const conta = await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: SENHA, email_confirm: true });
    expect(conta.error).toBeNull();
    const { error } = await banco.from("equipe").insert({
      usuario_id: conta.data.user!.id,
      codigo_acesso: codigoEquipe,
      nome: `Equipe ${sufixo}`,
      papel: "administrador",
      troca_senha_obrigatoria: false,
    });
    expect(error).toBeNull();
  });

  // Espera as transições de cor acabarem: no meio delas o axe mede um tom que ninguém lê.
  const semViolacoes = async (page: Page) => {
    // allSettled: animação cancelada (a tela mudou) rejeita, e também já acabou.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animacao) => animacao.finished)).then(() => {}));
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  };

  const entrar = async (page: Page, caminho: string, codigo: string, senha: string) => {
    await page.goto(caminho);
    await page.getByLabel("Código de acesso").fill(codigo);
    await page.getByLabel("Senha", { exact: true }).fill(senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/segundo-fator$/);
    await page.getByRole("button", { name: "Configurar o aplicativo" }).click();
    const segredo = await page.getByTestId("segredo").innerText();
    await page.getByLabel("Número de 6 dígitos").fill(totp(segredo));
    await page.getByRole("button", { name: "Confirmar" }).click();
  };

  test("equipe cadastra o cliente, o cliente autoriza o suporte e encerra", async ({ page, browser }) => {
    test.setTimeout(120_000);
    await entrar(page, "/equipe/entrar", codigoEquipe, SENHA);
    await expect(page).toHaveURL(/\/equipe\/clientes$/);
    await semViolacoes(page);

    await page.goto("/equipe/clientes/novo");
    const campos: [string, string][] = [
      ["Código do município no TCE-CE", sufixo.slice(1)],
      ["Nome do município", "Município Fictício"],
      ["Sigla do código de acesso", "EQP"],
      ["Nome da entidade", nomeCliente],
      ["CNPJ", `2222222222${sufixo}`],
      ["Endereço", "Rua Fictícia, 1"],
      ["Telefone", "8800000000"],
      ["Gestor (nome e cargo)", "Gestor Fictício, Prefeito"],
      ["Número do contrato", "1/2026"],
      ["Licitação ou dispensa", "Dispensa 1/2026"],
      ["Valor por mês (R$)", "1.000,00"],
      ["Início", "2026-01-01"],
      ["Fim", "2026-12-31"],
      ["Fiscal do contrato e portaria", "Fiscal Fictício"],
      ["Primeiro administrador", nomeAdmin],
    ];
    for (const [rotulo, valor] of campos) await page.getByLabel(rotulo, { exact: true }).fill(valor);
    await page.getByLabel("Combustível").check();
    await semViolacoes(page);
    await page.getByRole("button", { name: "Cadastrar e criar o acesso" }).click();
    const aviso = await page.getByRole("status").innerText();
    const codigoAdmin = aviso.match(/Código de acesso: (\S+)/)![1]!;
    const provisoria = aviso.match(/Senha provisória: (\S+)/)![1]!;

    // Ficha: módulos e situação.
    await page.goto("/equipe/clientes");
    await page.getByRole("link", { name: nomeCliente }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(nomeCliente);
    const ficha = new URL(page.url()).pathname;
    await semViolacoes(page);
    await page.goto(`${ficha}?aba=modulos`);
    await expect(page.getByLabel("Combustível")).toBeChecked();
    await page.getByLabel("Manutenção").check();
    await page.getByLabel("Motivo da mudança").fill("aditivo fictício");
    await page.getByRole("button", { name: "Salvar módulos" }).click();
    await expect(page.getByRole("status")).toHaveText("Módulos salvos.");

    await page.goto(`${ficha}?aba=acesso`);
    await expect(page.getByText("Sem autorização.")).toBeVisible();
    await page.getByLabel("Motivo", { exact: true }).fill("implantação concluída");
    await page.getByRole("button", { name: "Ativar cliente" }).click();
    await expect(page.getByText("Ativo. Acesso liberado.")).toBeVisible();
    await semViolacoes(page);

    // O administrador do cliente entra com a senha provisória e autoriza.
    const outro = await browser.newContext();
    const cliente = await outro.newPage();
    await entrar(cliente, "/entrar", codigoAdmin, provisoria);
    await expect(cliente).toHaveURL(/\/nova-senha$/);
    await cliente.getByLabel("Senha nova", { exact: true }).fill(SENHA);
    await cliente.getByLabel("Repita a senha", { exact: true }).fill(SENHA);
    await cliente.getByRole("button", { name: "Salvar senha" }).click();
    await expect(cliente).toHaveURL(/\/inicio$/);
    await aceitar(cliente);
    await cliente.goto("/equipe/clientes");
    await expect(cliente).toHaveURL(/\/inicio$/);
    await cliente.goto("/administracao/suporte");
    await cliente.getByLabel("Por que a equipe precisa entrar").fill("Ajuda no cadastro");
    await cliente.getByRole("button", { name: "Autorizar", exact: true }).click();
    await expect(cliente.getByRole("cell", { name: "Valendo" })).toBeVisible();
    await semViolacoes(cliente);

    // A equipe vê os dados liberados.
    await page.goto(`${ficha}?aba=acesso`);
    await page.getByRole("link", { name: "Ver dados liberados (fica registrado)" }).click();
    const liberados = page.getByRole("group", { name: "Usuários do cliente" });
    await expect(liberados.getByRole("cell", { name: nomeAdmin })).toBeVisible();
    await semViolacoes(page);

    await cliente.getByRole("button", { name: "Encerrar acesso" }).click();
    await expect(cliente.getByRole("cell", { name: /Encerrada em/ })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Sem autorização.")).toBeVisible();
    await expect(liberados).toHaveCount(0);
    // A consulta aparece na trilha do cliente.
    await cliente.goto("/administracao/auditoria?acao=suporte.consulta");
    await expect(cliente.getByRole("cell", { name: "Equipe FROTTA" }).first()).toBeVisible();
    await outro.close();

    // Novo acesso do administrador do cliente: só com motivo.
    await page.goto(`${ficha}?aba=acesso`);
    await page.getByText(`Novo acesso para ${nomeAdmin}`).click();
    await page.getByLabel("Motivo do novo acesso").fill("ab");
    await page.getByRole("button", { name: "Gerar senha provisória" }).click();
    await expect(page.getByText("Escreva o motivo do novo acesso.")).toBeVisible();
    await page.getByLabel("Motivo do novo acesso").fill("senha esquecida");
    await page.getByRole("button", { name: "Gerar senha provisória" }).click();
    await expect(page.getByRole("status")).toContainText("Senha provisória:");

    // Registros e CSV.
    await page.goto("/equipe/registros");
    await expect(page.getByRole("region", { name: "Registros" })).toContainText(nomeCliente);
    await expect(page.getByRole("region", { name: "Registros" })).toContainText("Motivo: senha esquecida");
    await semViolacoes(page);
    const [arquivo] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Baixar CSV" }).click()]);
    expect(await readFile(await arquivo.path(), "utf8")).toContain(nomeCliente);

    // Equipe: incluir pessoa.
    await page.goto("/equipe/pessoas");
    await page.getByLabel("Nome", { exact: true }).fill(`Suporte ${sufixo}`);
    await page.getByRole("region", { name: "Incluir pessoa" }).getByLabel("Pode ver dados de clientes").check();
    await page.getByRole("button", { name: "Incluir na equipe" }).click();
    await expect(page.getByRole("status")).toContainText(/Código de acesso: FRT-\d{4}/);
    await expect(page.getByRole("row", { name: new RegExp(`Suporte ${sufixo}`) }).getByRole("cell", { name: "Sim", exact: true })).toBeVisible();
    await semViolacoes(page);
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
