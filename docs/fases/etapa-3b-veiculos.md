# Etapa 3b: veículos (989)

**Objetivo:** cadastro do veículo igual ao CRLV, lista e ficha, com anexos, documento e histórico.

**Base:** quadros T10, T11 e T12; `docs/tce-ce-sim-frota.md`, tabela 989.

## Decisões

| Assunto | Decisão |
|---|---|
| Tabelas | `veiculos`, `leituras` (hodômetro), e o esquema de `destinacoes` e `baixas` (funções e telas na 3d), porque a lista mostra secretaria e situação |
| Situação | Não se grava: a visão `veiculos_situacao` deriva das destinações e baixas |
| Repetido | RENAVAM único por município (Prefeitura e Câmara). A tela só diz "já cadastrado" |
| Máquina | Sem RENAVAM: fica no sistema, não vai ao SIM; placa e chassi opcionais |
| Já no TCE | `ja_no_sim`: o veículo já foi enviado antes. Não sai de novo na 989 e a edição avisa o que exige requerimento |
| Quem vê | Gestor geral, administrador e controle interno: tudo. Demais: só veículo com destinação ativa na sua secretaria |
| Quem escreve | Gestor geral |
| Tombo | Guardado como digitado; sai com 20 posições, zeros à esquerda (pergunta 14) |

## Diferenças dos quadros

- Sem consumo médio, gasto no ano e abas de abastecimento e manutenção com dados (etapas 4 e 5): a aba diz que ainda não há lançamentos.
- Sem valor atual e depreciação (não há regra definida).
- Fotos e CRLV entram depois de salvar, na ficha (o anexo precisa do veículo).
- "Importar planilha" só aparece na 3e. Colunas ajustáveis ficam para depois.

## Tarefas

1. Migration `20261216200000_veiculos.sql` e `supabase/tests/veiculos.test.sql`.
2. `src/lib/sim/frota.ts`: linhas do banco para registros do SIM, com o que já foi enviado; Vitest com frota fictícia sem erro em `montarPacote`.
3. `src/lib/frota/veiculo.ts` (Zod) com Vitest.
4. Telas `/veiculos`, `/veiculos/novo`, `/veiculos/[id]`, `/veiculos/[id]/editar`; coluna "Dados do SIM".

## Pronto quando

- [ ] pgTAP: isolamento; RENAVAM repetido no município recusado; responsável só vê a sua secretaria.
- [ ] Vitest: 989 gerada sem erro.
- [ ] Playwright no CI: cadastra, anexa CRLV, emite a ficha.
