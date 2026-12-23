# AGENTS.md — Instruções para agentes de IA

Regras para qualquer agente de IA (Claude Code, Cursor, Copilot) que trabalhe neste projeto. Siga para manter o código consistente e bem feito.

## 01 Objetivo

FROTTA: sistema de gestão de frota para Prefeituras e Câmaras do Ceará. Registra o dia a dia da frota e gera os arquivos que o TCE-CE exige no SIM (tabelas 989 a 995). Detalhes em `PRD.md` e `docs/requisitos.md`.

## 02 Antes de começar

- [ ] Leia `PRD.md` para os objetivos.
- [ ] Leia `DESIGN_SYSTEM.md` para a interface.
- [ ] Leia `ARCHITECTURE.md` para a estrutura.
- [ ] Confira os componentes que já existem antes de criar um novo.
- [ ] Entenda a estrutura de pastas.
- [ ] Para qualquer regra do SIM, leia `docs/tce-ce-sim-frota.md`.
- [ ] Para decidir o que construir, a fonte é `docs/requisitos.md`; para qual tela, `docs/mapa-de-telas.md`.

## 03 Regras gerais

- TypeScript estrito e Next.js (App Router). Sem `any` sem justificativa em comentário.
- Siga o design system: cores, fontes e espaçamentos só pelos tokens de `DESIGN_SYSTEM.md`. Nunca escreva um HEX solto no componente.
- Textos da tela em português do Brasil, em linguagem simples. Erros dizem o que houve e como corrigir.
- Reaproveite componentes. Código modular e pequeno.
- Não crie arquivos desnecessários. Não duplique regra: a regra do SIM vive num lugar só (`src/lib/sim`).
- Todo lançamento e toda mudança de cadastro passa pela trilha de auditoria (`SECURITY.md`).
- Nunca consulte o banco dentro de um laço (problema N+1). Veja `ARCHITECTURE.md`.
- Antes de dizer que terminou: rode os testes e o lint e diga o que não conseguiu verificar.

## 04 Padrões de código

- Componentes funcionais, nomes claros, componentes pequenos.
- Siga `CODE_STYLE.md`.
- Validação de dados com Zod, no servidor e no formulário, com o mesmo esquema.
- Código acessível e semântico: HTML correto, foco visível, contraste conferido.

## 05 Segurança

- Nunca exponha chaves de API. Use variáveis de ambiente.
- A chave de serviço do Supabase nunca vai para o navegador.
- Valide toda entrada do usuário, também no servidor.
- Trate os erros sem mostrar detalhes internos ao usuário.
- Todo acesso a dados respeita o RLS por entidade e secretaria.
- Siga `SECURITY.md`.

## 06 Comandos úteis

Valem depois que o projeto for criado.

```bash
# Instalar dependências
npm install

# Rodar em desenvolvimento
npm run dev

# Verificar tipos e estilo
npm run tipos
npm run lint

# Testes
npm test            # Vitest (unidade)
npm run test:e2e    # Playwright (ponta a ponta, inclui axe)

# Banco (Supabase local)
npx supabase start
npx supabase db reset   # aplica migrations e seed
npx supabase test db    # testes do banco

# Build
npm run build
```

## 07 Precisa de ajuda?

- Veja a documentação em `docs/`.
- Olhe exemplos no código existente.
- Siga os padrões que já existem.
- Pergunte antes de mudanças grandes: troca de biblioteca, mudança de estrutura, mudança em regra do SIM.

**Dica final:** construir devagar e certo é melhor do que construir rápido e refazer. O dado que vai ao TCE precisa estar correto na origem.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
