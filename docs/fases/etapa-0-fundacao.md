# Fundação — Plano de implementação (Etapa 0)

**Situação (11/12/2026):** Tasks 1 a 6 feitas na branch `etapa-0`, PR #1 no repositório privado `karoenybernardino/Frotta`. Diferenças em relação ao texto abaixo: sem `zod`, `@supabase/ssr` e `fflate` por enquanto (entram quando forem usados); componentes em `PascalCase` (`Botao.tsx`, `Campo.tsx`, `Painel.tsx`); sem variante "vidro" no painel, porque o web não usa vidro (`DESIGN_SYSTEM.md`, 05); `politicaCsp` fica em `src/lib/csp.ts`; tokens copiados de `docs/telas/base.css`. Sem Docker na máquina: pgTAP só no CI. Graphify (Task 7, Step 1) não rodado.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** repositório com app vazio, CI que barra erro, tema claro e escuro, CSP e convenção de RLS, portados do LicCONT, sem tela nem tabela de negócio.

**Architecture:** app Next.js único. A base (CI, convenção de GRANT e RLS, CSP com nonce, configuração) vem de `C:\Users\karoe_j3g79yv\Documents\LicCont`, só leitura; o visual é próprio do FROTTA, com tokens semânticos em variáveis CSS.

**Tech Stack:** Next.js 16.4, React 19.3, TypeScript estrito, Tailwind 4, Supabase CLI 3.0.0, Vitest 5, Playwright, axe, pgTAP, Semgrep, Gitleaks, GitHub Actions.

**Spec:** `docs/plano-de-desenvolvimento.md` (seções 2, 5, 7, 9), `DESIGN_SYSTEM.md` (02 a 07 e 12), `SECURITY.md`.

## Global Constraints

- Dependências de produção em versão exata, iguais às do LicCONT onde existirem: `next` 16.4.5 ou correção mais nova de 16.4, `react` e `react-dom` 19.3.1, `zod` 4.6.7, `@supabase/ssr` 0.12.7, `fflate` 0.8.3. Node 24.
- Cores só da tabela da seção 03 do `DESIGN_SYSTEM.md`, com os valores de `docs/telas/base.css`, em `src/app/globals.css`. Nenhum HEX em componente.
- `docs/telas/` é referência visual e fica fora do app (não é servida pelo Next).
- Fontes Sora (400, 600, 700) e Barlow (600, 800), por `next/font`.
- Tema do web: escuro quando não há escolha gravada; opções `claro`, `escuro`, `aparelho`; atributo `data-tema` no `<html>`; chave `frotta-tema`.
- Nomes de código em português (`CODE_STYLE.md`). Interface em português.
- Só planos gratuitos. Nenhum segredo no repositório ou no chat. pgTAP roda só no CI.
- LicCONT é **só leitura**. Não copiar nada específico dele: `three`, `tesseract`, etiquetas, mapa, dado de demonstração, ids de projeto ou nome de marca.

## Review Focus

1. Tabela nova em `public` sem RLS: CI falha.
2. Aparelho no claro e ninguém escolheu tema: abre escuro, sem piscar e sem erro de CSP no console.
3. `localStorage` bloqueado ou com valor inválido: a página abre no escuro, sem quebrar.
4. Contraste de um par de tokens abaixo do mínimo: teste falha.
5. CI com zero testes em `vitest`, `playwright` ou pgTAP: falha.

---

### Task 1: Esqueleto, scripts e cabeçalhos

**Files:**
- Create: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.mts`, `.gitignore`, `.gitattributes`, `.env.example`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`
- Modify: `CLAUDE.md`, `README.md`
- Test: `src/app/page.test.tsx`

**Interfaces:**
- Produces: scripts `dev`, `build`, `start`, `lint`, `tipos` (`next typegen && tsc --noEmit`), `test` (`vitest run`), `test:e2e`.

- [ ] **Step 1:** `git init -b main`. `.gitignore`: `node_modules`, `.next`, `.env*` menos `.env.example`, `test-results`, `playwright-report`, `graphify-out/cache`, `amostra`, `.claude/settings.local.json`. Conferir com `git status` que nada sensível entra; fazer o primeiro commit só com documentos e marca.
- [ ] **Step 2:** Escrever `package.json` a partir do do LicCONT, sem as dependências excluídas nas Global Constraints; copiar e limpar `tsconfig.json`, `eslint.config.mjs` (sem `public/ocr`), `vitest.config.mts`, `next.config.ts` (sem `bodySizeLimit`). Acrescentar `noUncheckedIndexedAccess: true`. Rodar `npm install`.
- [ ] **Step 3: Teste que falha.** `page.test.tsx` afirma um `heading` nível 1 com o texto `FROTTA`.
- [ ] **Step 4:** `npm test`. Esperado: FAIL, `page.tsx` não existe.
- [ ] **Step 5:** `layout.tsx` (`lang="pt-BR"`, título `FROTTA`) e `page.tsx` com `<main><h1>FROTTA</h1></main>`.
- [ ] **Step 6:** `npm run lint && npm run tipos && npm test && npm run build`. Esperado: tudo passa.
- [ ] **Step 7:** `.claude/launch.json`: acrescentar a configuração `app` (`npm run dev`, porta 3000), mantendo `telas`. `CLAUDE.md`: manter `@AGENTS.md` e acrescentar as nove regras fixas da seção 9 do plano e a etapa atual. `.env.example` só com nomes: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- [ ] **Step 8:** `git commit -m "chore: esqueleto do projeto"`

### Task 2: Tokens e contraste

**Files:**
- Create: `src/lib/contraste.ts`
- Modify: `src/app/globals.css`, `DESIGN_SYSTEM.md` (tokens de estado do modo escuro), `src/app/layout.tsx` (fontes)
- Test: `src/lib/contraste.test.ts`

**Interfaces:**
- Produces: `contraste(a: string, b: string): number` (HEX de 6 dígitos, razão WCAG); variáveis CSS `--bg --surface --text --text-muted --border --accent --accent-text --sucesso --erro --info` em `:root` (claro) e `[data-tema="escuro"]`.

- [ ] **Step 1: Teste que falha.** `contraste("#FFFFFF","#000000")` é 21. O teste **lê o `globals.css`** e extrai os tokens dos dois blocos (não copia valores). Para cada modo afirma ≥ 4,5 em `text`, `text-muted`, `accent-text`, `sucesso`, `erro` e `info`, cada um sobre `bg` **e** sobre `surface`; e ≥ 3 entre `accent` e o texto do botão âmbar (`#002941`).
- [ ] **Step 2:** `npm test -- contraste`. Esperado: FAIL.
- [ ] **Step 3:** Implementar a razão WCAG 2 e copiar os tokens de `docs/telas/base.css` (blocos `:root` e `[data-tema="escuro"]`, já aprovados com as telas, inclusive `--fundo`, `--principal` e os fundos de estado). Par que falhar corrige o token, nunca o teste, e a mudança volta para `base.css` e `DESIGN_SYSTEM.md`.
- [ ] **Step 4:** Rodar. Esperado: PASS. Fontes em `layout.tsx`.
- [ ] **Step 5:** `git commit -m "feat(tema): tokens com teste de contraste"`

### Task 3: Tema sem piscar e CSP

**Files:**
- Create: `src/proxy.ts`, `src/lib/tema.ts`, `src/ui/seletor-tema.tsx`, `src/ui/script-tema.tsx`, `playwright.config.ts`
- Modify: `src/app/layout.tsx`
- Test: `src/lib/tema.test.ts`, `tests/e2e/tema.spec.ts`

**Interfaces:**
- Produces: `type Preferencia = "claro" | "escuro" | "aparelho"`; `resolverTema(gravado: string | null, aparelhoEscuro: boolean): "claro" | "escuro"`; `politicaCsp(nonce: string, opts: { dev: boolean; supabaseUrl?: string }): string` exportada de `src/proxy.ts`.

- [ ] **Step 1: Testes que falham.** `resolverTema`: `(null,false)` e `("lixo",false)` → `"escuro"`; `("aparelho",true)` → `"escuro"`; `("aparelho",false)` → `"claro"`; `("claro",true)` → `"claro"`; `("escuro",false)` → `"escuro"`. `politicaCsp` fora de `dev` não contém `unsafe-eval` e contém `frame-ancestors 'none'`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar. O `proxy.ts` parte do `politica()` do LicCONT, **só a CSP**, sem sessão nem módulos. O script de tema lê o nonce de `headers()`.
- [ ] **Step 4:** Playwright (contra o build de produção, porta 3100, config do LicCONT sem `globalSetup`): com `colorScheme: "light"` e sem gravação, `html[data-tema="escuro"]` já na primeira pintura (conferir o atributo em `domcontentloaded`); com `localStorage` desativado por script (`Storage.prototype.getItem` que lança), a página abre no escuro; **zero** mensagem de CSP no console; alternar os três valores persiste no recarregar; cabeçalho `content-security-policy` presente; axe sem violação nos dois modos.
- [ ] **Step 5:** `npm run test:e2e`. Esperado: PASS.
- [ ] **Step 6:** `git commit -m "feat(tema): tema sem piscar e CSP com nonce"`

### Task 4: Componentes base e página de apoio

**Files:**
- Create: `src/ui/botao.tsx`, `src/ui/cartao.tsx`, `src/ui/campo.tsx`, `src/app/design/page.tsx`
- Test: `src/ui/ui.test.tsx`, `tests/e2e/design.spec.ts`

**Interfaces:**
- Produces: `Botao({ variante: "principal" | "destaque", ...props })`; `Cartao({ superficie: "vidro" | "solida", children })`; `Campo({ rotulo, erro?, ...props })` (rótulo sempre visível, `erro` ligado por `aria-describedby`, `aria-invalid`).

- [ ] **Step 1: Testes que falham.** `disabled` não dispara clique; `Campo` com `erro` tem o texto associado e `aria-invalid="true"`; `Cartao` `solida` não tem classe com `backdrop`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar com os tokens; altura mínima 40 px; foco visível. `prefers-reduced-motion` e `prefers-reduced-transparency` deixam o vidro sólido.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** `/design` responde 404 se `process.env.FROTTA_DESIGN !== "1"`. `design.spec.ts` (o servidor de teste sobe com a variável): axe sem violação nos dois modos, sobre o degradê e sobre o vidro. Um teste de unidade da página afirma que sem a variável chama `notFound`.
- [ ] **Step 6:** `npm run test:e2e`. Esperado: PASS. `git commit -m "feat(ui): componentes base"`

### Antes da Task 5 (você)

Criar o repositório privado no GitHub e enviar o `main`. Sem ele não há CI, e o pgTAP só roda no CI. Se ele não existir, as Tasks 5 e 6 ficam esperando.

### Task 5: Convenção do banco

**Files:**
- Create: `supabase/config.toml`, `supabase/migrations/20261203120000_convencao.sql`, `supabase/seed.sql`, `supabase/tests/convencao.test.sql`

**Interfaces:**
- Produces: esquema `app`; nenhum privilégio padrão a `anon` e `authenticated`; nenhuma tabela de negócio.

- [ ] **Step 0:** Criar `.github/workflows/ci.yml` só com o job `pgtap` do LicCONT (gatilho `pull_request`) e abrir um PR de rascunho.
- [ ] **Step 1: Teste que falha (pgTAP).** Ajustar `plan(n)` ao número final. Base: `convencao_isolamento.test.sql` do LicCONT, sem `prefeitura_atual`. Mais três asserções sobre o **catálogo inteiro**: toda tabela de `public` tem `relrowsecurity`; nenhuma tem privilégio de `anon`; toda função `security definer` de `public` e `app` tem `search_path` fixo. Numa segunda parte, dentro da transação, criar uma tabela sem RLS e afirmar que a consulta de conferência a encontra (prova que o teste enxerga).
- [ ] **Step 2:** Enviar ao PR; job `pgtap` falha porque a migration não existe. Esperado: FAIL.
- [ ] **Step 3:** Migration: parte 1 da `convencao_grant_rls.sql` do LicCONT (revogações) e o esquema `app`, **sem** `prefeitura_atual` (o vínculo do FROTTA vem de tabela, na Etapa 2). `config.toml`: `project_id = "frotta"`, `auto_expose_new_tables = false`, Postgres 17.
- [ ] **Step 4:** Job `pgtap`. Esperado: PASS.
- [ ] **Step 5:** `git commit -m "feat(banco): convenção de GRANT e RLS"`

### Task 6: CI e prova de que ele barra

**Files:**
- Create: `.github/workflows/ci.yml`, `.github/dependabot.yml`, `.github/pull_request_template.md`, `docs/decisoes/0001-ambientes.md`, `docs/decisoes/0002-protecao-do-main.md`, `docs/decisoes/0003-migracoes-pelo-ci.md`

**Interfaces:**
- Produces: jobs `lint`, `tipos`, `vitest`, `playwright`, `pgtap`, `semgrep`, `gitleaks`.

O arquivo já existe só com o job `pgtap` (Task 5, Step 0); completar.

- [ ] **Step 1:** Copiar o `ci.yml` do LicCONT (ações fixadas por SHA). Tirar o job `migracoes` (entra na Etapa 2, com banco de produção) e a preparação do Supabase do job `playwright` (a Etapa 0 não usa banco na tela). Acrescentar ao job `pgtap` um passo que falha se `supabase/tests` não tiver arquivo `.sql`.
- [ ] **Step 2:** Dependabot semanal (`npm`, `github-actions`). Modelo de PR: o que mudou, como testar, chaves que faltam, o que não foi verificado, lista da seção 10 do `SECURITY.md`.
- [ ] **Step 3:** Decisões: ambientes (Supabase local no CI; produção só na Etapa 2; vaga na conta a confirmar), proteção do `main`, migrations pelo CI (regra de compatibilidade do LicCONT 0005).
- [ ] **Step 4: Provar.** Num PR descartável, uma quebra por vez, revertendo cada uma antes da próxima, conferir o job vermelho: (a) tabela sem RLS → `pgtap`; (b) chave falsa aleatória no formato `AKIA` + 16 caracteres (não a `…EXAMPLE` da documentação, que o Gitleaks costuma ignorar) → `gitleaks`; (c) token com contraste baixo → `vitest`; (d) sem arquivos de teste → `vitest`. Registrar os links no PR. Fechar sem merge e apagar a branch no GitHub e na máquina.
- [ ] **Step 5:** PR real com os 7 jobs verdes. `git commit -m "ci: verificações obrigatórias"`

### Task 7: Mapa e entrega

**Files:**
- Modify: `README.md`, `docs/plano-de-desenvolvimento.md` (situação da Etapa 0)

- [ ] **Step 1:** `/graphify` na raiz; conferir que `graphify-out/cache` não entra no git.
- [ ] **Step 2:** Passos seus, listados no PR com o lugar exato: ligar o repositório na Vercel (Hobby só até o piloto); **confirmar se a conta Supabase tem vaga**; nenhuma variável é necessária ainda.
- [ ] **Step 3:** `git commit -m "docs: fecha a etapa 0"`

## Pronto quando

- [ ] Os 7 jobs verdes num PR e as quatro quebras da Task 6 provadas.
- [ ] Escuro por padrão, sem piscar, sem erro de CSP, axe limpo nos dois modos.
- [ ] Nenhum segredo no histórico (`gitleaks git .` limpo).
- [ ] Você aprova.
