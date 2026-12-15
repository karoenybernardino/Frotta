# Etapa 6a: fechamento do mês e pacote

**Objetivo:** a pessoa confere o mês, fecha, gera os arquivos do SIM (989 a 995) e registra a entrega à contabilidade, só pela tela. Depois de fechado, o mês não aceita lançamento novo.

**Base:** quadros T80, T81, T82 e T84; `docs/requisitos.md` (fechamento e histórico); `docs/tce-ce-sim-frota.md` (prazo e pacote); modelo: etapas 5a e 5b.

## Decisões

| Assunto | Decisão |
|---|---|
| Modelo | `fechamentos` (um por entidade e mês: situação `fechado`, `entregue` ou `reaberto`, resumo de registros e SHA-256 por tabela, quem fechou e quando, quem recebeu na contabilidade e quando) e `pacotes_sim` (cada geração do `.zip`: nome, SHA-256, resumo, quem e quando). Um fechamento ativo por mês (índice único parcial); o reaberto fica como história |
| Escrita | Só por funções `security definer`: `fechar_mes`, `reabrir_mes`, `registrar_entrega`, `registrar_pacote`. Tabelas só com SELECT para `authenticated`. Quem escreve: só o gestor geral. Quem lê: gestor geral e controle interno |
| Conferência | A regra do SIM vive em `src/lib/sim`. A ação do servidor roda `conferirFrota` e só chama `fechar_mes` com zero erro. O banco não repete a regra do SIM (regra 5); ele guarda o resumo e trava o mês |
| Fechar | Só mês que já terminou (antes do mês de hoje, fuso de Fortaleza). Mês sem registro pode ser fechado (sai "Nada no mês" e sem `.zip`) |
| Trava do mês | Gatilho `app.barrar_mes_fechado` em abastecimentos, ordens (linhas de veículo), destinações, baixas, veículos (entrada), locações e cessões: **inserir** com data no mês fechado recusa, e **cancelar** lançamento do mês fechado recusa. O que veio da importação já enviado (`ja_no_sim`) passa. Mensagem diz o mês e manda reabrir ou pedir requerimento |
| Reabrir | Só mês `fechado` (nunca `entregue`), com motivo de 10 letras ou mais. Fica na trilha |
| Entrega | `registrar_entrega(mês, quem recebeu, data)`: nome de 2 a 60 letras (dado pessoal: fora da trilha), data não antes do fechamento nem depois de hoje. Depois de entregue só requerimento (6b) |
| `ja_no_sim` | Continua querendo dizer "veio já enviado na importação". "Enviado" do mês vem do fechamento `entregue`; assim o arquivo do mês entregue continua saindo igual |
| Pacote | `/fechamento/pacote?mes=AAAAMM` gera o `.zip` no modo contabilidade, só de mês fechado ou entregue, confere o SHA-256 por tabela com o do fechamento (se mudou, recusa e manda reabrir) e grava em `pacotes_sim`. `/veiculos/sim` (prévia do 5a) continua para mês aberto |
| Relatório de conferência | PDF no timbrado (ficha `fechamento`, dono `fechamento`): registros por tabela, SHA-256, quem fechou. Anexo do recibo da contabilidade (categoria `recibo`) |
| Telas | T80 Fechamento (`/fechamento`), T81 Erros (`/fechamento/erros`), T82 Arquivos gerados (`/fechamento/arquivos`), T84 Layout do SIM (`/administracao/layout-sim`, só leitura) |
| T84 | Mostra a versão do manual em uso e as tabelas. **Enviar layout novo pela tela fica fora**: layout muda por PR em `src/lib/sim` (regra 5), com teste byte a byte. Registrado como decisão |
| Módulo | `combustivel` e `manutencao` não precisam estar ligados para fechar: o fechamento é da entidade |
| Fora desta parte | Requerimento e correção de dado enviado (6b); Início, alertas e relatórios (6c) |

## Tarefas

1. Migration `20261219100000_fechamento.sql` e `supabase/tests/fechamento.test.sql`.
2. `src/lib/fechamento/`: regras puras (mês, prazo, resumo, erros por tabela), esquema Zod, ações, leitura; Vitest.
3. Telas T80, T81, T82 e T84; menu "Prestação de contas (SIM)".
4. Rota do pacote e ficha do relatório de conferência.
5. e2e `tests/e2e/fechamento.spec.ts` (fecha um mês fictício só pela tela).
6. Plano (seção 4) e `CLAUDE.md` atualizados.

## Pronto quando

- [ ] pgTAP: fechar mês corrente recusa; lançar em mês fechado recusa (abastecimento, OS, destinação); cancelar em mês fechado recusa; reabrir libera; entregue não reabre; outro perfil, outra entidade e anon recusam; sem INSERT, UPDATE nem DELETE direto.
- [ ] Vitest: erros agrupados por tabela; prazo; mês fechável; resumo e SHA-256 estáveis.
- [ ] Playwright: mês sem registro fecha, recusa lançamento, reabre com motivo, fecha de novo, registra a entrega e deixa de reabrir; as telas passam no axe. O caminho com erro (botão recusa, lista de erros) fica no Vitest e o `.zip` com dados, no `/veiculos/sim` já testado; o e2e não cria veículo com RENAVAM por falta de apoio, o que fica para a 6c.
- [ ] Tipos, lint, Vitest e build verdes.
