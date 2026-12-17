# Etapa 8b: requisição, posto e oficina

Telas: T43 nova requisição, T44 requisições, T45 conferência da nota do posto, T46 cotas, T48 abastecimento por requisição, T52 solicitação de serviço, T53 cotação entre oficinas, P01 a P05 portal do posto e da oficina (referência em `docs/telas/`). Branch `etapa-8b`, base `main`.

## Decisões

| Assunto | Decisão |
|---|---|
| Decisão 9 do plano (portal do posto no computador) | **Manter.** As telas P01 a P05 já estão desenhadas e não custam serviço novo. O app de celular do posto, se vier, é outra etapa |
| Quem é o posto e a oficina | Dois perfis novos de fora: `posto` e `oficina`, sem secretaria. Cada conta liga a **um** fornecedor do mesmo tipo (`acessos_fornecedor`), feito só pelo administrador da entidade na tela do usuário |
| O que o posto vê | Só as requisições do fornecedor dele. Não lê abastecimentos, veículos nem fornecedores. A oficina vê só os pedidos em que foi convidada e a própria cotação |
| Entrada de fora | O login é o mesmo do FROTTA (P01). Sem segundo fator obrigatório para posto e oficina (só administrador, gestor geral e controle interno têm). Risco aceito: a conta só enxerga o próprio fornecedor |
| Requisição | Código `REQ-AAAA-NNNN` por entidade e ano, veículo, posto, combustível, limite de litros e validade (padrão 24 h, de 1 a 168). Emite o gestor geral ou o responsável da secretaria do veículo |
| Uso único | O posto digita o código; o banco trava a linha, confere dono, situação e validade e grava o abastecimento. Confirmada, cancelada ou vencida não vale de novo |
| Bloqueio "sem autorização prévia" | Regra da entidade (`entidade_regras`), desligada por padrão. Ligada, `lancar_abastecimento` do gestor só passa com requisição válida do veículo naquele posto, e a gasta. Importação do cartão não é barrada |
| Compatibilidade | `app.gravar_abastecimento` mantém assinatura e comportamento e vira porta do gestor; o miolo (`gravar_abastecimento_em`) recebe a entidade e é o que o posto usa. Regra ligada só quando a entidade quiser |
| Cotas | Por veículo ou por secretaria, em litros por mês. Emitir requisição soma o abastecido do mês e o autorizado que ainda vale; passou da cota, recusa |
| Nota do posto | O fiscal do contrato ou o gestor digita número, período e valor; o sistema soma os abastecimentos do posto no período e marca **Confere** ou **Diverge** com a diferença |
| Cotação | Pedido de serviço a 1 a 5 oficinas ativas. Cada oficina orça (valor e prazo, pode atualizar enquanto aberto). O responsável escolhe; se não for o menor valor, o motivo é obrigatório. As outras ficam "não escolhida". A oficina escolhida conclui com a data |
| Fora | **QR Code** (imagem e leitura pela câmera) pede uma biblioteca nova, que não foi autorizada: o código impresso e digitado cumpre o papel. Anexos de nota e comprovantes de oficina ficam para depois; ordem de serviço a partir da cotação escolhida também (hoje o gestor abre a OS à mão) |

## Tarefas

1. Migrations `20261221090000_papeis_posto_oficina.sql` (valores do enum, sozinhos) e `20261221100000_requisicao_posto_oficina.sql`.
2. pgTAP `supabase/tests/requisicao_posto_oficina.test.sql` e as 7 tabelas na lista de `acesso_isolamento.test.sql`.
3. `src/lib/requisicoes/` (esquemas, ações) e perfis novos em `src/lib/cadastro/regras.ts`.
4. Telas `/requisicoes`, `/requisicoes/nova`, `/requisicoes/[id]`, `/cotas`, `/notas-posto`, `/manutencao/pedidos` (lista, novo, detalhe), `/posto`, `/posto/historico`, `/oficina`; menu próprio de posto e oficina; ligação do fornecedor na tela do usuário.
5. e2e `tests/e2e/requisicao-posto-oficina.spec.ts`.
6. LGPD: linha nova no mapa de dados.

## Pronto quando

- [ ] pgTAP: só o gestor e o responsável da secretaria emitem; posto de outro fornecedor não vê nem usa o código; uso único; limite de litros; cota; regra ligada barra o lançamento sem requisição; oficina vê só a própria cotação; outra entidade não vê nada.
- [ ] Vitest dos esquemas; Playwright do fluxo; `npm run tipos`, `lint`, `vitest`, `build`.
