# Etapa 3d: destinação (992), baixa (993) e virada de exercício

**Objetivo:** linha do tempo de cada veículo nas unidades, com as travas do SIM no banco, e o reenvio de janeiro.

**Base:** quadros T15, T16 e T17; `docs/tce-ce-sim-frota.md`, tabelas 992 e 993.

## Decisões

| Assunto | Decisão |
|---|---|
| Escrita | Só pelas funções `destinar`, `dar_baixa` e `virar_exercicio` (gestor geral). Sem INSERT direto |
| Travas | Data não antes da anterior; hodômetro não menor que a última leitura; rateio só em outra unidade; motivo 1 só locado, 4 só cedido, 5 e 6 só próprio; 2 e 3 pedem a nova destinação na mesma transação |
| Rateio | Motivos 1, 4, 5 e 6 baixam todas as destinações ativas do veículo |
| Referência | Mês da remessa em coluna própria: a virada usa janeiro e mantém a data de inclusão original (pergunta 13) |
| Virada | Copia a estrutura orçamentária que faltar no ano novo e grava todas as destinações numa transação. Hodômetro em 31/12 não menor que a última leitura até 31/12 |
| Documentos | Termo de destinação e termo de baixa em PDF, anexos e histórico |
| Prévia dos arquivos | `/veiculos/sim?mes=AAAAMM` baixa o `.zip` da frota (modo contabilidade) ou lista os erros. A tela de fechamento é da etapa 6 |

## Diferenças dos quadros

- "Conferir baixa" abre uma página de confirmação, não uma janela.
- A virada mostra todos os veículos, sem paginar (uma conferência só).

## Tarefas

1. Migration `20261216400000_destinacao.sql` e `supabase/tests/destinacao.test.sql`.
2. `src/lib/frota/destinacao.ts` (Zod) com Vitest; 992 e 993 no teste da frota fictícia.
3. Telas `/destinacao`, `/veiculos/[id]/baixa`, `/destinacao/virada`; rota `/veiculos/sim`.

## Pronto quando

- [ ] pgTAP: cada trava no limite; virada não duplica; outro perfil não baixa.
- [ ] Vitest: 992 e 993 sem erro.
- [ ] Playwright no CI: destina, baixa com nova destinação, vira o ano.
