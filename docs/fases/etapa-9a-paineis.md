# Etapa 9a: painéis e prefeito (T04, T05, T08, T19)

Base: `docs/requisitos.md` (RF11, alertas, relatórios), quadros `t04`, `t05`, `t08`, `t19`.

## Decisões

1. **Perfil `prefeito`** novo, só leitura, vale para todas as unidades, sem segundo fator (plano 5.2). Ele **não ganha RLS de leitura nas tabelas da frota** (elas têm CPF): lê só agregados por duas funções (`custos_veiculos`, `painel_sim`).
2. **Situação do SIM no T08:** as correções são calculadas em TypeScript com dado que o prefeito não lê. Quando o gestor ou o controle interno abre o Início, o app grava o retrato do mês (`resumos_sim`: tabelas prontas, correções, alertas graves sem nome de pessoa). O T08 mostra a data do retrato.
3. **Portal da Transparência:** `portal_decisoes` (histórico, sem apagar); a situação atual é a última linha. Só o prefeito grava (`definir_portal`), com motivo. Começa desligado. As páginas públicas são a 10a.
4. **Antieconômico** = manutenção no ano ≥ 30% do valor de mercado (requisitos). Falta a coluna: `veiculos.valor_mercado`, no cadastro do veículo. **Ocioso** = situação ocioso, ou em uso sem movimento há mais de 30 dias. Alerta de remanejamento: mais de 60 dias.
5. **Custo** = combustível + manutenção + locação (RF11). Locação cobrada por hora não entra (não há horas rodadas no mês); a tela diz isso.
6. **Exportação:** uma rota única (`/relatorios/baixar`) gera CSV, Excel e PDF no timbrado a partir do mesmo `Relatorio`; a impressão é a da tela. Vale para todos os relatórios desta e das próximas partes. Excel escrito à mão com `fflate` (sem dependência nova).

## Tarefas

1. Migrations: `papel` ganha `prefeito` (arquivo próprio); `gestao_paineis` (vínculo sem unidade, `valor_mercado` com GRANT, `portal_decisoes`, `decisoes_destino`, `resumos_sim`, funções, RLS, auditoria). pgTAP `gestao.test.sql`; união da lista em `acesso_isolamento.test.sql` e em `auditoria_frota`.
2. `src/lib/gestao`: ocioso, antieconômico, custo por km, locação por mês. Vitest nos limites.
3. Exportação: `xlsx` de escrita, tabela no PDF, rota `baixar`. Vitest.
4. Relatórios: custo por veículo, ociosos e antieconômicos, alertas, portal (histórico).
5. T19 (`/ociosos`) com decisão de destino registrada.
6. T08 (`/prefeito`) com portal liga/desliga; menu curto; redirecionamento do Início.
7. T05: alertas novos (CNH, veículo parado, manutenção 30%, revisão preventiva, cota, ajuste de tanque) e exportação.
8. T04: indicadores (custo por km, frota em uso/ociosa/manutenção, preventivas em dia, pendências de documento) e notas divergentes para o fiscal.
9. Playwright `gestao.spec.ts` com axe.

## Fora desta parte

- Filtro global de secretaria no topo; central de relatórios com filtros de condutor e fornecedor (9d, T90).
- Alertas sem dado no sistema: consumo fora da referência do modelo, abastecimento fora do horário do município, locado abaixo da franquia por 3 meses; licenciamento e seguro (9b).
- Combustível de tanque próprio no custo por veículo.
