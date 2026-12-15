# Etapa 6b: requerimento de correção de dado enviado

**Objetivo:** depois que o mês foi entregue à contabilidade, o dado dele não se edita. Para corrigir, o gestor registra um requerimento ao TCE: um registro novo, ligado ao original, com o que mudou e por quê. O original nunca é apagado nem alterado.

**Base:** quadro T83; `docs/requisitos.md` (correção e requerimento); `docs/tce-ce-sim-frota.md` (campos com cadeado, `requerimento` no layout); modelo: etapas 5a e 6a.

**Ordem dos PRs:** esta parte usa o fechamento `entregue` da 6a para saber o que "já foi enviado". Por isso a branch sai da `etapa-6a` e o PR tem a 6a por baixo até ela entrar no `main` (o diff encolhe sozinho). As duas partes não mexem nos mesmos arquivos, salvo `menu.ts`, `fichas.ts`, `regras.ts` (anexos) e a função de anexos da migration, que a 6b só acrescenta.

## Decisões

| Assunto | Decisão |
|---|---|
| Modelo | `correcoes_sim`: tabela do SIM (994 ou 995), o lançamento original, o mês dele, `antes` e `depois` (os campos corrigíveis), motivo, situação (`registrada`, `protocolada`, `aceita`, `recusada`, `retirada`), protocolo do TCE e datas. Uma correção em aberto por lançamento (índice único parcial) |
| O que corrige | 994: data, hodômetro, litros, preço por litro, total, CPF e nome do servidor. 995: hodômetro, valor e serviço. O fornecedor e a oficina, campos com cadeado no layout, **não** mudam por esta tela: aparecem travados com a nota do quadro |
| Quando | Só lançamento já enviado: mês `entregue` (6a) ou `ja_no_sim` da importação. Antes disso, cancela-se e lança-se de novo |
| Escrita | Só por funções `security definer`: `registrar_correcao`, `protocolar_correcao`, `decidir_correcao`, `desistir_correcao`. Só o gestor geral. Tabela só com SELECT para `authenticated`; lê gestor geral e controle interno |
| Original | Intocado. A correção é um registro ao lado; aceita ou recusada, o lançamento original continua como foi enviado |
| Remessa | **Como a correção entra na remessa está em aberto com o TCE** (nota do quadro). Esta parte não gera arquivo de correção: guarda o pedido, o protocolo e a resposta. Quando o TCE responder, a regra entra em `src/lib/sim` |
| Requerimento | PDF no timbrado (ficha `correcao`): identifica o lançamento, mostra antes e depois campo a campo, o motivo e a linha de assinatura. CPF só com os 3 dígitos do meio |
| Dado pessoal | CPF e nome do servidor ficam em `antes` e `depois`; esses campos e o motivo livre ficam fora da trilha de auditoria |
| Motivo | Mínimo de 20 letras, na tela e no banco |
| Tela | T83 (`/fechamento/correcao` e `/fechamento/correcao/[id]`): escolher o lançamento enviado, corrigir, registrar; na ficha: requerimento em PDF, protocolo do TCE, resposta, anexos (protocolo e resposta do TCE) e histórico |
| Fora desta parte | Entrar na remessa; correção da 989 a 993 (só 994 e 995 aqui, as de maior volume); fornecedor |

## Tarefas

1. Migration `20261219200000_correcao_enviado.sql` e `supabase/tests/correcao_enviado.test.sql`.
2. `src/lib/correcao/`: esquemas Zod por tabela, comparação antes e depois, ações, leitura; Vitest.
3. T83: escolha do lançamento, formulário, ficha da correção; item no menu.
4. Ficha `correcao` no PDF e categorias de anexo.
5. e2e `tests/e2e/correcao.spec.ts`.

## Pronto quando

- [ ] pgTAP: lançamento de mês não entregue recusa; entregue aceita; campo fora da lista recusa; sem mudança recusa; motivo curto recusa; duas em aberto recusa; fluxo registrada, protocolada, aceita; recusada e retirada; original intocado; outro perfil, outra entidade, anon recusam; sem escrita direta.
- [ ] Vitest: comparação de antes e depois, total fechado, esquema por tabela, CPF mascarado.
- [ ] Playwright: sem mês entregue a tela explica o que falta, e requerimento inexistente dá 404, ambos sem violação de acessibilidade. O caminho completo (corrigir, requerimento em PDF, protocolo e resposta) fica no pgTAP e no Vitest: o e2e dele pede um veículo com RENAVAM, que o apoio de testes ainda não cria.
- [ ] Tipos, lint e Vitest verdes.
