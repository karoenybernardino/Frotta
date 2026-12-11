# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Definida pelo usuário em 02/12/2026, igual à do projeto Prummo. Versões existem no npm em 02/12/2026 (Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5); nada instalado ainda:
- Next.js 16.4 com React 19.3 e TypeScript.
- Tailwind CSS 4.
- Supabase, com migrations, seed e testes do banco dentro da pasta `supabase`.
- pdf-lib e pdf.js para PDFs (relatórios), e docx para gerar Word (gerador de TR/ETP, RF14).
- Zod para validar os dados (inclusive as regras do SIM).
- Testes: Vitest (unidade), Playwright (ponta a ponta) e axe (acessibilidade), rodando no CI do GitHub Actions.

Da lista original, ficaram de fora por serem específicas do Prummo: Three.js / React Three Fiber (mapa 3D) e Tesseract.js (OCR de digitalizações).

## Users

Três perfis com o mesmo peso de design, confirmado pelo usuário:
- **Operador de frota** (servidor da prefeitura ou da Câmara): lança abastecimentos, manutenções e ordens de serviço no computador e gera os arquivos do SIM.
- **Motorista**: usa o celular em campo, com sinal fraco no interior do Ceará, para abastecimento, checklist e foto do hodômetro.
- **Auditor de leitura** (Controle Interno, Câmara): consulta e verifica, sem editar, com trilha de auditoria.

Clientes: Prefeituras e Câmaras Municipais do Ceará. Prefeitura, Câmara e consórcio são clientes separados (decisão de 02/12/2026).

## Product Purpose

Gerir a frota de prefeituras e câmaras (veículos, motoristas, abastecimento, manutenção, locados, cedidos, baixa) e entregar a prestação de contas ao TCE-CE no formato do SIM (tabelas 989 a 995, arquivos .VCL em .zip mensal) sem retrabalho e sem erro de formato. Sucesso: o arquivo mensal passa na validação do PGI no SimWeb e o gestor consegue provar quem lançou cada dado.

## Positioning

FROTTA trava o dado errado na hora do lançamento (hodômetro, litros acima do tanque, intervalo mínimo, preço contra a referência ANP) e mantém segregação de funções e trilha de auditoria. Nenhum concorrente analisado anuncia segregação de funções nem alerta de antieconomicidade. Concorrente mais direto: SimFrota (Ceará). Análise em docs/analise-concorrentes.md.

## Operating Context

- Prestação de contas mensal pelo SimWeb do TCE-CE; prazo dia 30 do mês seguinte; formato ASCII, vírgula, sem acentos nos arquivos.
- Dois modos principais de abastecimento: autorização com faturamento mensal (64% dos registros reais de out/2025) e cartão de combustível (34%); cartão corporativo e suprimento de fundos são poucos.
- Uso no computador do setor de frota e no celular do motorista, incluindo áreas com internet ruim.
- Fontes: manual SIM 2026 (docs/tce-ce-sim-frota.md) e requisitos (docs/requisitos.md, RF01 a RF22).

## Capabilities and Constraints

- Fonte da verdade dos requisitos: docs/requisitos.md. MVP fase 1: RF01 a RF04, RF07, RF08, RF12, exportador e validador do SIM.
- Em aberto: município-piloto; tratamento de tanque próprio na tabela 994 (perguntar ao TCE-CE); manual do consórcio ainda não lido; fases dos itens marcados [novo] não revisadas pelo usuário.
- App nativo do motorista (Android e iPhone) está previsto além do sistema web (confirmado em 02/12/2026). É uma superfície futura e precisa de passada própria de plataforma (ios/android) antes de ser desenhada.
- Termos: SIM, PGI, SimWeb, tabelas 989 a 995 (VM, VL, VC, DV, BV, CV, CM), antieconomicidade, segregação de funções.

## Brand Commitments

Nome FROTTA. Logo, cores, fontes e tokens estão em marca/logo/MARCA-FROTTA.md e marca/logo/frotta-tokens.json: petróleo #002941, âmbar #F2A93B (nunca como texto sobre fundo branco; texto usa #9A5B0C), fontes Sora (interface) e Barlow (títulos e números), raios 10px e 16px. Tom sóbrio, de órgão público. A marca está decidida e não deve ser trocada.

## Evidence on Hand

- Logo e variantes em marca/logo/ (SVG e PNG).
- Dados reais abertos do TCE-CE (API em api-dados-abertos.tce.ce.gov.br/sim/): panorama de abastecimentos de out/2025 em docs/tce-ce-sim-frota.md; lista de municípios em docs/dados/municipios-tce-ce.csv; preços ANP em docs/dados/anp-ceara-semana-2026-11-22.csv.
- Não há depoimentos, clientes, preços ou casos de uso reais; não inventar.

## Product Principles

1. O dado correto entra na origem: validar no lançamento, não só na exportação.
2. Toda alteração tem autor e data: nada de dado sem prova de quem lançou.
3. Quem lança não aprova: segregação de funções visível na interface.
4. O sistema fala a língua do TCE: nomes, códigos e mensagens de erro iguais aos do SIM.
5. Funciona onde o servidor realmente trabalha: computador comum e celular com sinal fraco.

## Accessibility & Inclusion

Acessibilidade e transparência são exigidas de órgãos públicos. Contraste já conferido nos tokens da marca. Padrão mínimo proposto: WCAG AA (proposta minha, ainda não confirmada pelo usuário). Usuários com níveis variados de familiaridade com tecnologia no serviço público municipal.
