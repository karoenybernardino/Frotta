# Etapa 8d: preventivo, pneus, veículo substituto e tanque próprio

Telas: T54 planos preventivos, T55 pneus, T56 veículo substituto, T65 tanques e saldo, T66 entrada por compra, T67 saída e transferência, T68 ajuste de estoque (referência em `docs/telas/`). Requisitos: RF08 e RF13. Branch `etapa-8d`, base `main`.

## Decisões

| Assunto | Decisão |
|---|---|
| Quem mexe | Plano, pneu e substituto: gestor geral ou responsável da secretaria do veículo (`app.pode_mexer_veiculo`). Tanque: só o gestor geral. Leitura de tanque: gestor, fiscal, controle interno e administrador |
| Plano preventivo | Medido em km, meses ou horas. A situação sai da última revisão: **Perto de vencer** com 10% do intervalo faltando, **Vencida** em zero. O km de hoje vem do hodômetro mais recente do veículo (`app.ultima_leitura`) |
| Horas | O sistema não tem horímetro. O plano em horas guarda a leitura atual e o gestor a atualiza na tela. Sem leitura, a situação fica "Sem leitura" |
| Pneu | Um pneu ativo por posição e um número de fogo ativo por entidade. Trocar na posição manda o antigo para o histórico (nada se apaga). O sulco só diminui; abaixo de 1,6 mm é **ilegal**, abaixo de 3 mm "troca em breve". Rodízio troca a posição de dois pneus do mesmo veículo |
| Substituto | Um veículo só entra em uma substituição ativa, como parado ou como substituto. Encerrar libera os dois. O motivo é texto livre (o número da OS), sem ligação com `ordens_servico` por enquanto |
| Tanque | Saldo = soma dos movimentos. Movimento **não se altera nem se apaga** (gatilho); erro se corrige com ajuste justificado. Entrada pede nota, fornecedor e preço; passa da capacidade, recusa. Saída pede veículo e hodômetro, confere o combustível, o saldo e a última leitura, e registra a leitura do veículo. Transferência só entre tanques do mesmo combustível, em duas linhas ligadas |
| Ajuste | A medição vira o saldo. Justificativa de 20 letras no mínimo. Diferença acima de 2% fica marcada (`acima_de_2pct`) e aparece no movimento: o controle interno vê. Aviso ativo por e-mail ou sino fica para a etapa de alertas |
| SIM | A saída de tanque próprio **não** cria linha em `abastecimentos`, então não vai ao 994: o TCE-CE ainda não respondeu como tratar fornecedor e preço (RF13). A tela avisa |
| Dado pessoal | Nenhum campo novo guarda dado pessoal. Não há linha nova no mapa de dados da LGPD |
| Fora | Anexo da foto da régua e do laudo no ajuste (pede gancho de anexo próprio), pneu por vida útil estimada, plano preventivo por modelo do veículo, estoque de peças, alerta de estoque baixo fora da tela, e o preço médio do estoque |

## Tarefas

1. Migration `20261222100000_preventivo_pneus_tanques.sql`: `planos_preventivos`, `pneus`, `substituicoes`, `tanques`, `movimentos_tanque` e as funções de escrita.
2. pgTAP `supabase/tests/preventivo_pneus_tanques.test.sql` e as 5 tabelas na lista de `acesso_isolamento.test.sql`.
3. `src/lib/preventivo/`, `src/lib/tanques/` (esquemas, regras e ações) com Vitest.
4. Telas `/planos`, `/pneus`, `/substituicoes`, `/tanques`, `/tanques/entrada`, `/tanques/saida`, `/tanques/ajuste` e os itens do menu.
5. e2e `tests/e2e/preventivo-pneus-tanques.spec.ts`.

## Pronto quando

- [ ] pgTAP: papel certo por tabela; responsável de outra secretaria não mexe; um pneu por posição; rodízio; uma substituição por veículo; saldo nunca negativo nem acima da capacidade; movimento imutável; ajuste marcado acima de 2%; outra entidade não vê nada.
- [ ] Vitest dos esquemas e das situações; Playwright do fluxo; `npm run tipos`, `lint`, `vitest`, `build`.
