// Entidade fictícia com pessoas, para os testes com banco.
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, type Browser, type Page } from "@playwright/test";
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
  // Motorista, guarda e responsável precisam de unidade no vínculo.
  const unidade = randomUUID();
  const comUnidade = papeis.filter((p) => !["administrador", "gestor_geral", "controle_interno", "posto", "oficina", "prefeito"].includes(p));
  if (comUnidade.length) ok(await banco.from("unidades").insert({ id: unidade, entidade_id: entidade, nome: "Unidade de Teste" }));
  const codigos: Record<string, string> = {};
  const ids: Record<string, string> = {};
  for (const [i, papel] of papeis.entries()) {
    codigos[papel] = `${sigla}-${String(Math.floor(Math.random() * 9000) + 1000 + i).slice(-4)}`;
    const { data } = ok(
      await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: PROVISORIA, email_confirm: true }),
    );
    const id = data.user!.id;
    ok(await banco.from("usuarios").insert({ id, entidade_id: entidade, codigo_acesso: codigos[papel], nome: `Pessoa ${papel}` }));
    ok(await banco.from("vinculos").insert({ entidade_id: entidade, usuario_id: id, unidade_id: comUnidade.includes(papel) ? unidade : null, papel }));
    ids[papel] = id;
  }
  return { banco, entidade, municipio, codigos, ids, unidade };
}

/** Primeiro acesso: confirma os Termos de uso e a Política de privacidade. */
export async function aceitar(page: Page) {
  await page.getByRole("checkbox", { name: /Li os Termos de uso/ }).check();
  await page.getByRole("button", { name: "Li e confirmo" }).click();
  await expect(page.getByRole("button", { name: "Li e confirmo" })).toHaveCount(0);
}

/** Primeiro acesso: segundo fator, senha própria e tela inicial. */
export async function entrar(page: Page, codigo: string, comFator = true) {
  await page.goto("/entrar");
  await page.getByLabel("Código de acesso").fill(codigo);
  await page.getByLabel("Senha", { exact: true }).fill(PROVISORIA);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  // Posto e oficina não têm segundo fator.
  if (comFator) {
    await page.getByRole("button", { name: "Configurar o aplicativo" }).click();
    await page.getByLabel("Número de 6 dígitos").fill(totp(await page.getByTestId("segredo").innerText()));
    await page.getByRole("button", { name: "Confirmar" }).click();
  }
  await page.getByLabel("Senha nova", { exact: true }).fill(NOVA);
  await page.getByLabel("Repita a senha", { exact: true }).fill(NOVA);
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(page).toHaveURL(/\/(inicio|posto|oficina|m|prefeito)$/);
  await aceitar(page);
}

export async function semViolacoes(page: Page) {
  for (const tema of ["claro", "escuro"]) {
    await page.waitForLoadState("networkidle"); // o envio de anexo ainda atualiza a tela e regrava o tema
    // O script de início grava o tema antes da página ler: um envio de anexo que ainda atualiza a tela não desfaz a escolha.
    await page.addInitScript((t) => localStorage.setItem("frotta-tema", t), tema);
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

/** Veículo diesel com destinação em 02/01 do ano, pela tela. Devolve o id. O órgão e a unidade (10.1001) já precisam existir. */
export async function criarVeiculoDestinado(page: Page, ano: number, o: { modelo: string; placa?: string; tanque: string; km: string }) {
  await page.goto("/veiculos/novo");
  await page.getByLabel("Marca", { exact: true }).fill("Marca");
  await page.getByLabel("Modelo e versão").fill(o.modelo);
  if (o.placa) await page.getByLabel("Placa", { exact: true }).fill(o.placa);
  await page.getByLabel("Ano de fabricação").fill("2024");
  await page.getByLabel("Ano do modelo").fill("2024");
  await page.getByLabel("Combustível").selectOption("D");
  await page.getByLabel("Capacidade do tanque (litros)").fill(o.tanque);
  await page.getByLabel("Vínculo com a entidade").selectOption("P");
  await page.getByLabel("Entrou na frota em").fill(`${ano}-01-02`);
  await page.getByLabel("Hodômetro no cadastro (km)").fill(o.km);
  await page.getByRole("button", { name: "Salvar veículo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Marca ${o.modelo}`);
  const veiculo = /\/veiculos\/([0-9a-f-]{36})/.exec(page.url())![1]!;

  await page.goto("/destinacao");
  const opcao = await page.getByLabel("Veículo", { exact: true }).locator("option", { hasText: o.modelo }).textContent();
  await page.getByLabel("Veículo", { exact: true }).selectOption({ label: opcao! });
  await page.getByLabel("Órgão e unidade orçamentária").selectOption({ label: `10.1001 Hospital Fictício (${ano})` });
  await page.getByLabel("Data de inclusão").fill(`${ano}-01-02`);
  await page.getByLabel("Finalidade", { exact: true }).selectOption("2");
  await page.getByLabel("Hodômetro na inclusão (km)").fill(o.km);
  await page.getByRole("button", { name: "Salvar destinação" }).click();
  await expect(aviso(page, "Destinação salva.")).toBeVisible();

  return veiculo;
}

/**
 * Frota mínima para os testes de combustível, pela tela (o service_role não tem GRANT em órgãos, veículos e
 * fornecedores): órgão e unidade, um veículo destinado, um fornecedor e o módulo de combustível. Devolve o id do veículo e a sessão do gestor (o primeiro acesso só vale uma vez).
 * `codigos` precisa ter administrador e gestor_geral.
 */
export async function prepararCombustivel(
  browser: Browser,
  o: { codigos: Record<string, string>; entidade: string; banco: SupabaseClient; modelo: string; placa?: string; tanque: string; km: string; fornecedor: "posto" | "administradora" | "oficina"; documento: string; modulo?: "combustivel" | "manutencao" },
) {
  const ano = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));
  const { error } = await o.banco.from("entidade_modulos").insert({ entidade_id: o.entidade, modulo: o.modulo ?? "combustivel", ativo: true, motivo: "teste" });
  expect(error).toBeNull();

  const admin = await (await browser.newContext()).newPage();
  await entrar(admin, o.codigos.administrador!);
  await admin.goto(`/administracao/orgaos?ano=${ano}`);
  await admin.getByLabel("Código do órgão").fill("10");
  await admin.getByLabel("Nome do órgão").fill("Saúde Fictícia");
  await admin.getByRole("button", { name: "Salvar órgão" }).click();
  await expect(aviso(admin, "Órgão salvo.")).toBeVisible();
  await admin.getByLabel("Órgão", { exact: true }).selectOption({ label: "10 · Saúde Fictícia" });
  await admin.getByLabel("Código da unidade").fill("1001");
  await admin.getByLabel("Nome da unidade").fill("Hospital Fictício");
  await admin.getByRole("button", { name: "Salvar unidade" }).click();
  await expect(admin.getByRole("cell", { name: "Hospital Fictício" })).toBeVisible();
  await admin.context().close();

  const page = await (await browser.newContext()).newPage();
  await entrar(page, o.codigos.gestor_geral!);
  const veiculo = await criarVeiculoDestinado(page, ano, { modelo: o.modelo, placa: o.placa, tanque: o.tanque, km: o.km });

  await page.goto("/fornecedores/novo");
  await page.getByLabel("Nome", { exact: true }).fill("Fornecedor Fictício Teste");
  await page.getByLabel("Tipo", { exact: true }).selectOption(o.fornecedor);
  await page.getByLabel("Número do documento").fill(o.documento);
  await page.getByRole("button", { name: "Salvar fornecedor" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fornecedor Fictício Teste");
  const estado = await page.context().storageState();
  await page.context().close();
  return { veiculo, estado };
}

/**
 * Roteiro de acessibilidade, parte automática: Tab alcança todos os controles, o foco sempre aparece
 * e com zoom de 200% (metade da largura de 1280) nada obriga a rolar para o lado.
 */
export async function tecladoEZoom(page: Page) {
  const antes = page.viewportSize()!;
  await page.waitForLoadState("networkidle");
  const esperados = await page.evaluate(() => {
    const grupos = new Set<string>();
    let n = 0;
    for (const el of document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')) {
      if (el.tabIndex < 0 || el.matches(":disabled, input[type=hidden]") || !el.checkVisibility({ visibilityProperty: true })) continue;
      // Num grupo de opções o Tab para uma vez só, na marcada.
      if (el instanceof HTMLInputElement && el.type === "radio") {
        if (grupos.has(el.name) || (!el.checked && document.querySelector(`input[name="${el.name}"]:checked`))) continue;
        grupos.add(el.name);
      }
      el.dataset.tecla = String(n++);
    }
    (document.activeElement as HTMLElement | null)?.blur();
    return n;
  });
  const vistos = new Set<string>();
  const semFoco: string[] = [];
  // Data e hora têm várias paradas dentro do mesmo campo: por isso a folga.
  for (let i = 0; i < esperados * 4 + 10 && vistos.size < esperados; i++) {
    await page.keyboard.press("Tab");
    const atual = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el?.dataset.tecla) return null;
      const e = getComputedStyle(el);
      return { id: el.dataset.tecla, visivel: e.outlineStyle !== "none" || e.boxShadow !== "none", quem: el.outerHTML.slice(0, 120) };
    });
    if (!atual) continue;
    // Vale a primeira parada no campo: no botão do calendário quem desenha o foco é o navegador, dentro do campo.
    if (!vistos.has(atual.id) && !atual.visivel) semFoco.push(atual.quem);
    vistos.add(atual.id);
  }
  const faltaram = await page.evaluate(
    (ids) => [...document.querySelectorAll<HTMLElement>("[data-tecla]")].filter((el) => !ids.includes(el.dataset.tecla!)).map((el) => el.outerHTML.slice(0, 120)),
    [...vistos],
  );
  expect(faltaram, "o Tab não alcança").toEqual([]);
  expect([...new Set(semFoco)], "foco sem destaque").toEqual([]);

  await page.setViewportSize({ width: 640, height: 360 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "rola para o lado no zoom de 200%").toBeLessThanOrEqual(0);
  await page.setViewportSize(antes);
}
