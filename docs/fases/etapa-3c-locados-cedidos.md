# Etapa 3c: locados (990) e cedidos (991)

**Objetivo:** contrato de locação e termo de cessão ligados ao veículo, com franquia de km e vigência.

**Base:** quadros T13 e T14; `docs/tce-ce-sim-frota.md`, tabelas 990 e 991.

## Decisões

| Assunto | Decisão |
|---|---|
| Tabelas | `locacoes` e `cessoes`. Veículo pode ter vários ao longo do tempo (renovação); número não repete por veículo |
| Regra | Só veículo com vínculo L recebe locação; só C recebe cessão (gatilho) |
| Km do mês | Última leitura do mês menos a última antes dele. A leitura é lançada na própria tela (`leituras`) até a etapa 4 |
| Vigência da locação | Campo "fim" opcional, para o alerta de contrato vencendo |
| Documentos | PDF do registro, anexos (contrato ou termo) e histórico, em página própria |

## Diferenças dos quadros

- O novo contrato e o novo termo são páginas, não janelas.
- O alerta de franquia usa o mês corrente.

## Tarefas

1. Migration `20261216300000_contratos_frota.sql` e `supabase/tests/contratos_frota.test.sql`.
2. `src/lib/frota/contratos.ts` (Zod, km do mês, situação da vigência) com Vitest; 990 e 991 no teste da frota fictícia.
3. Telas `/locados`, `/locados/novo`, `/locados/[id]`, `/cedidos`, `/cedidos/novo`, `/cedidos/[id]`; menu.

## Pronto quando

- [ ] pgTAP: isolamento; locação em veículo próprio recusada.
- [ ] Vitest: 990 e 991 sem erro; franquia no limite exato.
- [ ] Playwright no CI: veículo locado, contrato, leitura e alerta de franquia.
