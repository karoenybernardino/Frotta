# FROTTA

Sistema de gestão de frota para Prefeituras e Câmaras do Ceará. Gera os arquivos de veículos do SIM (TCE-CE, tabelas 989 a 995) com validação na origem e trilha de auditoria.

**Estado do projeto:** Etapa 0 (fundação) concluída; Etapa 1 (núcleo do SIM) concluída no código, teste no PGI antes do primeiro envio real. Requisitos, escopo, telas e design estão definidos nos documentos abaixo; os quadros das telas ficam em `docs/telas/`.

## Documentos

| Arquivo | O que tem |
|---|---|
| [docs/plano-de-desenvolvimento.md](docs/plano-de-desenvolvimento.md) | **Manual a seguir:** sistemas, módulos, LGPD, etapas, ferramentas |
| [docs/fases/etapa-0-fundacao.md](docs/fases/etapa-0-fundacao.md) | Plano da Etapa 0 (fundação) |
| [docs/fases/etapa-1-nucleo-sim.md](docs/fases/etapa-1-nucleo-sim.md) | Plano da Etapa 1 (gerador e conferidor do SIM) |
| [docs/dados/sim-layout-2026.csv](docs/dados/sim-layout-2026.csv) | Layout campo a campo das tabelas 989 a 995 |
| [docs/lgpd/pacote-lgpd.md](docs/lgpd/pacote-lgpd.md) | Mapa de dados, suboperadores, incidentes, retenção |
| [PRD.md](PRD.md) | Resumo do produto |
| [docs/requisitos.md](docs/requisitos.md) | **Fonte da verdade:** RF01 a RF22, regras, relatórios, fases |
| [docs/escopo-frotta.md](docs/escopo-frotta.md) | O que entrou e o que ficou de fora, após analisar concorrentes |
| [docs/mapa-de-telas.md](docs/mapa-de-telas.md) | Todas as telas por perfil e fase |
| [docs/tce-ce-sim-frota.md](docs/tce-ce-sim-frota.md) | Manual do SIM: campos, domínios, formato do arquivo, dados reais |
| [docs/analise-concorrentes.md](docs/analise-concorrentes.md) | Comparação com FrotaBox, SimFrota, FrotaGov, Evum e Fleet |
| [PRODUCT.md](PRODUCT.md) | Contexto de produto para as ferramentas de design |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Visual, modo claro e escuro, componentes |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Estrutura técnica |
| [CODE_STYLE.md](CODE_STYLE.md) | Padrões de código |
| [SECURITY.md](SECURITY.md) | Segurança, LGPD e auditoria |
| [TESTING.md](TESTING.md) | Estratégia de testes |
| [AGENTS.md](AGENTS.md) | Regras para agentes de IA |
| `marca/logo/` | Logo e manual da marca |

## Stack

Next.js 16.4, React 19.3, TypeScript, Tailwind CSS 4, Supabase (migrations, seed e testes em `supabase/`), Zod, Vitest, Playwright, axe. Detalhes em `ARCHITECTURE.md`.

## Como rodar

Quando o projeto for criado:

```bash
npm install
npx supabase start
npm run dev
```

Veja os comandos completos em `AGENTS.md`.
