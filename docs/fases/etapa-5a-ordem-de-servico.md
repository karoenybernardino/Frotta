# Etapa 5a: ordem de serviço, empenho prévio e a 995

**Objetivo:** registrar a ordem de serviço (OS) de manutenção, com uma ou mais viaturas, com as travas do TCE no banco, e fazer a tabela 995 sair no pacote do SIM.

**Base:** quadros T50 e T51; `docs/requisitos.md` (RF08 e "Regras de validação e alertas"); `docs/tce-ce-sim-frota.md`, tabela 995; modelo: etapa 4a.

## Decisões

| Assunto | Decisão |
|---|---|
| Modelo | `ordens_servico` (cabeçalho: número, data, oficina, empenho, responsável, situação) e `os_veiculos` (uma linha por veículo: hodômetro, valor, serviço, destinação). Cada linha vira um registro 995; o empenho se repete em cada uma, como o manual pede |
| Escrita | Só por funções `security definer`: `abrir_ordem_servico`, `adicionar_veiculo_os`, `retirar_veiculo_da_os`, `concluir_ordem_servico`, `cancelar_ordem_servico`. Sem INSERT, UPDATE nem DELETE direto. Quem escreve: só o gestor geral |
| Módulo | `manutencao` desligado recusa a escrita no banco |
| Empenho prévio | Data do empenho **igual** à da OS passa; **um dia depois** bloqueia. A conferência `empenhoPosterior` do SIM (`src/lib/sim/cruzar.ts`) acusa o mesmo no arquivo |
| Destinação | Cada linha aponta para a destinação ativa na data da OS, do mesmo ano (a 995 repete órgão e UO da 992). Sem ela, bloqueia. Baixa antes da data bloqueia; na mesma data passa |
| Data | A OS não pode ser depois de hoje |
| Hodômetro | Igual à última leitura passa; menor bloqueia. Para frente: leitura mais nova menor que a da OS bloqueia (igual passa). A OS passa a contar como leitura (`app.ultima_leitura`, `app.menor_leitura_depois` e a ficha do veículo) |
| Concorrência | A função trava a linha do veículo (`for update`) antes de ler o hodômetro, como na 4a. Índice único (OS, veículo) entre as não canceladas |
| Oficina | O prestador é um fornecedor do tipo `oficina` do cadastro (documento e nome vêm de lá, campos 11 a 13) |
| Número | Até 10 letras (campo 8). Único por entidade e ano entre as não canceladas. Empenho até 8 (campo 17) |
| Serviço | Até 255 letras (campo 15), por veículo |
| Valor | Maior que zero, 2 casas, por veículo (campo 14). A OS mostra a soma |
| Responsável | CPF com dígito conferido e nome (campos 18 e 19). Dado pessoal: fora da trilha |
| Situação | Aberta, concluída (com a data de conclusão, nunca antes da OS nem depois de hoje) ou cancelada (com motivo). OS não recebe veículo depois de concluída, cancelada ou enviada ao SIM |
| Correção | OS não se edita: retira-se o veículo errado ou cancela-se a OS, com motivo, e lança-se de novo. O que já foi ao SIM só por requerimento (etapa 6) |
| Trava na 4a | Abastecimento recusa se o veículo tem OS aberta na data, ou concluída depois da data (Manual de Fortaleza, `requisitos.md`). A autorização prévia continua sendo da 8b |
| 995 | `montarFrota` ganha as OS; a 995 sai no mês da OS (decisão de 08/12/2026, 614 de 614 em Sobral). O `.zip` de `/veiculos/sim` passa a levar a 995 |
| Fora desta parte | Telas e anexos (5b); solicitação, cotação, plano preventivo, pneus e peças (etapas 8 e 9); alerta de antieconomicidade (9a); mês fechado (6) |

## Tarefas

1. Migration `20261218100000_manutencao.sql` e `supabase/tests/manutencao.test.sql`.
2. `src/lib/sim/frota.ts`: `OrdemServicoSim`, a 995 no lote e `errosPorOrdem`; testes.
3. `src/lib/manutencao/`: esquema Zod, ações, leitura; Vitest.
4. `src/lib/frota/dados-sim.ts` lê as OS do mês.
5. Plano e `CLAUDE.md` atualizados.

## Pronto quando

- [ ] pgTAP: cada trava no limite exato (empenho, data, hodômetro, destinação, tamanhos, valor); outro perfil, outra secretaria, outra entidade e módulo desligado recusam; abastecimento recusa com OS aberta.
- [ ] Vitest: OS com dois veículos gera dois registros 995 sem erro; empenho um dia depois é acusado; 995 no mês da OS.
- [ ] Tipos, lint, Vitest e build verdes.
