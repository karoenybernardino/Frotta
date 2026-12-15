# Etapa 4a: lançamento de abastecimento e travas

**Objetivo:** lançar o abastecimento (SIM 994) com as travas do TCE no banco, sem furo por lançamentos simultâneos, e listar o mês.

**Base:** quadros T40 e T41; `docs/requisitos.md` (RF07 e "Regras de validação e alertas"); `docs/tce-ce-sim-frota.md`, tabela 994.

## Decisões

| Assunto | Decisão |
|---|---|
| Escrita | Só pela função `lancar_abastecimento` (e `cancelar_abastecimento`). Sem INSERT nem UPDATE direto. Quem lança e cancela: só o gestor geral (o responsável da secretaria lê o da sua unidade, mas não lê fornecedores; ele entra com a autorização, etapa 8b) |
| Módulo | `combustivel` desligado recusa o lançamento no banco |
| Destinação | O lançamento aponta para a destinação ativa na data, do **mesmo ano** da data (a 994 repete órgão e UO da 992). Sem ela, bloqueia. Em janeiro, sem a virada, bloqueia |
| Concorrência | A função trava a linha do veículo (`for update`) antes de ler o último hodômetro. Índice único (veículo, data, hodômetro) como segunda cerca. Prova com duas conexões (`scripts/teste-concorrencia.sh`, no CI) |
| Hodômetro | Igual ao anterior passa; menor bloqueia. Vale para trás (última leitura até a data) e para frente (leitura mais nova menor que a nova) |
| Trava de quantidade | Litros acima da capacidade do tanque bloqueiam (igual passa). Só unidade litro; m³ e kWh não têm tanque em litros |
| Combustível | Flex aceita G ou E; N (gasolina e GNV) aceita G ou N; T (etanol e GNV) aceita E ou N; H (híbrido) aceita G, E ou L; os demais, só o do cadastro |
| Pagamento e fornecedor | Cartão combustível (2): fornecedor tipo `administradora`. Autorização (1) e suprimento (4): tipo `posto`. Cartão corporativo (3): qualquer um dos dois (o manual não diz) |
| Servidor | CPF com dígito conferido e nome. Dado pessoal: fora da trilha de auditoria |
| Total | `valor_total` ≈ quantidade × preço é regra do SIM (`conferirTotal`, em `src/lib/sim`) e é conferida na ação do servidor, não no banco |
| Alertas | Não bloqueiam. Calculados no servidor (`src/lib/abastecimento/alertas.ts`) com os limites da entidade e gravados no lançamento: intervalo mínimo, duplicado (±1 km e ±1 L), preço acima do contrato, preço impossível, hodômetro repetido |
| Correção | Lançamento não se edita: cancela-se com motivo (some das contas, fica na trilha) e lança-se de novo. O que já foi ao SIM só por requerimento (etapa 6) |
| 994 | `montarFrota` ganha os abastecimentos; o `.zip` de `/veiculos/sim` passa a levar a 994 |
| Fora desta parte | Anexos e selo (4b); cartão (4c); autorização prévia (8b); OS em aberto (5); CNH e guarda (8a); mês fechado (6); horímetro de máquina (8d); preço × ANP (9c) |

## Diferenças dos quadros

- A conferência do T41 mostra as travas em texto antes de salvar, mas quem decide é o banco: a mensagem dele aparece se a leitura mudou no meio.
- O filtro "Com trava" do T40 lista o que a conferência do SIM (`cruzar`) acusa no mês, pois lançamento travado não chega a ser salvo.
- O quadro mostra comprovantes no formulário. Eles entram na 4b, pela página do lançamento.

## Tarefas

1. Migration `20261217100000_abastecimento.sql` (tabela, função, RLS, GRANT, auditoria, tipo `administradora`, `ultima_leitura` com abastecimentos) e `supabase/tests/abastecimento.test.sql`.
2. `src/lib/sim`: `conferirTotal` exportado de `cruzar.ts`; `frota.ts` monta a 994 e o último hodômetro; testes.
3. `src/lib/abastecimento/`: esquema Zod, alertas, ações, leitura para a tela; Vitest.
4. Telas `/abastecimentos` e `/abastecimentos/novo`; menu.
5. `scripts/teste-concorrencia.sh` e passo no job `pgtap`; Playwright do fluxo.

## Pronto quando

- [ ] pgTAP: cada trava no limite exato (igual passa, um a mais bloqueia); outro perfil, outra entidade e módulo desligado recusam.
- [ ] Concorrência: duas chamadas ao mesmo tempo, só uma entra.
- [ ] Vitest: abastecimentos fictícios geram a 994 sem erro; total, CPF e alertas nos limites.
- [ ] Playwright no CI: lança, vê na lista, tentativa com hodômetro menor é recusada.
