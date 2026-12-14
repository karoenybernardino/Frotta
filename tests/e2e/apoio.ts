// Entidade fictícia com pessoas, para os testes com banco.
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import { totp } from "./totp";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const semBanco = !chave && !process.env.CI;

const PROVISORIA = "Provisoria123";
const NOVA = "SenhaNova123";

export async function criarEntidade(sigla: string, papeis: string[]) {
  const banco = createClient(url!, chave!, { auth: { persistSession: false } });
  const ok = <T extends { error: unknown }>(r: T) => {
    expect(r.error).toBeNull();
    return r;
  };
  const sufixo = String(1000 + Math.floor(Math.random() * 9000));
  const municipio = sufixo.slice(1);
  ok(await banco.from("municipios").upsert({ codigo: municipio, nome: "Município Fictício" }, { ignoreDuplicates: true }));
  const entidade = randomUUID();
  ok(
    await banco.from("entidades").insert({
      id: entidade,
      municipio_codigo: municipio,
      tipo: "P",
      nome: "Prefeitura Fictícia de Teste",
      cnpj: `${Date.now()}${sufixo}`.slice(-14),
      sigla,
      situacao: "ativa",
    }),
  );
  const codigos: Record<string, string> = {};
  for (const [i, papel] of papeis.entries()) {
    codigos[papel] = `${sigla}-${String(Math.floor(Math.random() * 9000) + 1000 + i).slice(-4)}`;
    const { data } = ok(
      await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: PROVISORIA, email_confirm: true }),
    );
    const id = data.user!.id;
    ok(await banco.from("usuarios").insert({ id, entidade_id: entidade, codigo_acesso: codigos[papel], nome: `Pessoa ${papel}` }));
    ok(await banco.from("vinculos").insert({ entidade_id: entidade, usuario_id: id, unidade_id: null, papel }));
  }
  return { banco, entidade, municipio, codigos };
}

/** Primeiro acesso: segundo fator, senha própria e tela inicial. */
export async function entrar(page: Page, codigo: string) {
  await page.goto("/entrar");
  await page.getByLabel("Código de acesso").fill(codigo);
  await page.getByLabel("Senha", { exact: true }).fill(PROVISORIA);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.getByRole("button", { name: "Configurar o aplicativo" }).click();
  await page.getByLabel("Número de 6 dígitos").fill(totp(await page.getByTestId("segredo").innerText()));
  await page.getByRole("button", { name: "Confirmar" }).click();
  await page.getByLabel("Senha nova", { exact: true }).fill(NOVA);
  await page.getByLabel("Repita a senha", { exact: true }).fill(NOVA);
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

export async function semViolacoes(page: Page) {
  for (const tema of ["claro", "escuro"]) {
    await page.evaluate((t) => localStorage.setItem("frotta-tema", t), tema);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
}

export const aviso = (page: Page, texto: string) => page.getByRole("status").filter({ hasText: texto });

/** Máquina sem RENAVAM: o cadastro mais curto, para os testes de contrato e destinação. */
export async function criarMaquina(page: Page, modelo: string, vinculo: "P" | "L" | "C") {
  await page.goto("/veiculos/novo");
  await page.getByLabel("Marca", { exact: true }).fill("Marca");
  await page.getByLabel("Modelo e versão").fill(modelo);
  await page.getByLabel("Ano de fabricação").fill("2024");
  await page.getByLabel("Ano do modelo").fill("2024");
  await page.getByLabel("Vínculo com a entidade").selectOption(vinculo);
  await page.getByLabel("Entrou na frota em").fill("2026-01-02");
  await page.getByLabel("Hodômetro no cadastro (km)").fill("0");
  await page.getByRole("button", { name: "Salvar veículo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Marca ${modelo}`);
}
