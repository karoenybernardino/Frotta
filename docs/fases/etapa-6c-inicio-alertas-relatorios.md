# Etapa 6c: Início, alertas e dois relatórios mínimos

**Objetivo:** a pessoa abre o sistema e vê o que falta para fechar o mês, os alertas que pedem atenção e dois relatórios simples. É o que fecha a Etapa 6: quem nunca viu o sistema entra pelo Início e chega ao fechamento sem ajuda.

**Base:** quadros T04, T05 e T91; `docs/requisitos.md` ("Valores padrão dos alertas" e relatórios); modelo: etapas 5b e 6a. A branch sai da `etapa-6a` (usa o fechamento e os erros dela).

## Decisões

| Assunto | Decisão |
|---|---|
| Início (T04) | Troca a tela de boas-vindas. Mostra o mês que se fecha (o passado, ou o corrente se o passado já fechou), os 4 números, "Para resolver" (erros do SIM, alertas e prazos, com abas), o estado das 7 tabelas, o gasto de combustível em 6 meses (colunas) e por secretaria (barras). Dois botões: lançar abastecimento e abrir fechamento. Sem filtro de secretaria: quem é de uma secretaria já vê só a dela pelo RLS |
| Números | Veículos em uso (situação "em uso" de `veiculos_situacao`, de todos os não baixados); combustível do mês, com a variação sobre o mês anterior; consumo médio em km/l; em manutenção (OS abertas, com quantas há mais de 15 dias) |
| Consumo | Por veículo e mês, na visão `consumo_veiculo_mes`: (hodômetro final − inicial) ÷ (litros − litros do primeiro abastecimento do mês), só litros e só veículo com 2 abastecimentos ou mais. Sem isso, "sem dado" e nunca zero. A média da frota é a soma dos km ÷ a soma dos litros |
| Alertas (T05) | Calculados no servidor, sem tabela de alerta: (1) os códigos que o abastecimento já guarda (hodômetro repetido, duplicado e preço impossível são graves; intervalo curto e preço acima do contrato são de atenção); (2) contrato, locação e termo de cessão que vencem em até 30 dias (grave com 7 dias ou menos ou vencido); (3) OS aberta há mais de 15 dias (grave com mais de 30). Documento (CNH) e manutenção acima de 30% do valor chegam com as etapas 8 e 9 |
| Tratar | `alertas_tratados` (uma linha por alerta tratado, chave estável). Só o gestor geral escreve, pela função `tratar_alerta`, com justificativa de 15 letras ou mais; lê gestor geral e controle interno. A justificativa fica na trilha de auditoria (o quadro promete). Alerta tratado sai dos abertos e aparece em Tratados com quem tratou |
| Limites | Os 30 e 15 dias e os pesos de gravidade ficam em `src/lib/alertas`; os limites configuráveis do T98 (`regras_alerta`) continuam sendo os do abastecimento, aplicados no lançamento |
| Relatórios (T91) | `/relatorios`: (1) abastecimento por veículo no mês, com filtro de secretaria e total; (2) arquivos SIM do mês, com registros e situação por tabela. Saída: CSV e impressão. **PDF e Excel ficam para a Etapa 9** (relatórios completos; exigem escrever planilha, e não há dependência para isso). Quem lê: gestor geral e controle interno |
| CSV | Rota `/relatorios/csv`, UTF-8 com BOM e `;` (abre certo no Excel brasileiro), valores neutralizados contra fórmula (`=`, `+`, `-`, `@` no começo) |
| Menu | "Alertas" e "Relatórios" ganham link |
| Fora desta parte | Painéis do prefeito, filtro por fornecedor, gráficos avançados (Etapa 9); o simulador de preço e CNH (8, 9) |

## Tarefas

1. Migration `20261219300000_inicio_alertas.sql` e `supabase/tests/inicio_alertas.test.sql`.
2. `src/lib/alertas/` (cálculo e ações) e `src/lib/painel/` (consumo e gráfico); Vitest.
3. Telas T04, T05 e T91; rota do CSV; menu.
4. e2e `tests/e2e/inicio.spec.ts`.

## Pronto quando

- [ ] pgTAP: a visão de consumo respeita o RLS (outra entidade e outra secretaria não leem); `tratar_alerta` recusa outro perfil, outra entidade, justificativa curta e chave inválida; sem escrita direta; segunda vez no mesmo alerta recusa.
- [ ] Vitest: alertas no limite exato (30 e 7 dias; 15 e 30 dias de OS), consumo sem dado, CSV neutraliza fórmula, colunas dos 6 meses.
- [ ] Playwright: o Início abre com os números e leva ao fechamento; Alertas e Relatórios abrem sem violação de acessibilidade; CSV baixa.
- [ ] Tipos, lint e Vitest verdes.
