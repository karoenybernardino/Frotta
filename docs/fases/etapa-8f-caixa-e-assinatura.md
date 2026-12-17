# Etapa 8f: caixa de entrada e assinatura

Telas: T110 caixa, T111 enviar pedido ou documento, T112 assinaturas, W04 conferir assinatura (referência em `docs/telas/`). Requisito: RF23. Branch `etapa-8f`, base `main`. Portada do jeito do Prummo Gestão (processo eletrônico), só para o que é da frota.

## Decisões

| Assunto | Decisão |
|---|---|
| Pedido | Um pedido vai de uma pessoa para **uma pessoa** ou **uma secretaria** (quem tem vínculo ativo nela). Tipos: compra, serviço, informação, documento. Número por entidade e ano (`0001/2026`). Depois de enviado não se apaga: só se conclui |
| Quem trata | Só quem recebe: analisar, despachar (para outra pessoa), devolver (volta a quem enviou, com comentário) e concluir (com comentário). Gestor geral e controle interno **leem** tudo, mas não tratam pedido que não é deles: a caixa não substitui a segregação de funções |
| Histórico | `pedido_movimentos`: cada passo com quem, para quem, comentário e hora. Nada se altera |
| Detalhes por tipo | O quadro T111 muda o formulário por tipo. Aqui cada tipo tem os mesmos campos (assunto, detalhes, "precisa até", veículo, prazo, prioridade). Campos próprios por tipo ficam para quando o pedido de compra e o de serviço virarem requisição (Etapa 9) |
| Assinatura | Pede-se a assinatura de um **documento já emitido** no timbrado (tabela `documentos`, imutável, com código e SHA-256). Upload de PDF avulso na tela de pedir assinatura fica de fora |
| Senha | A senha do FROTTA é conferida no servidor com um cliente descartável (como na troca de senha), com a mesma contagem de tentativas do login. Só então o servidor chama `assinar_documento` com a chave de serviço; a função **não é concedida** a `authenticated`, então ninguém assina chamando o banco direto |
| Registro | Nome, cargo informado na hora, data e hora, IP, aparelho e código da assinatura. O IP vem do servidor |
| Recusa | Com motivo. Assinatura assinada ou recusada não muda; para refazer, pede-se de novo em documento novo |
| Em lote | Marcar vários, uma senha, assinar. Máximo de 20 por vez |
| Conferência (W04) | Página pública `/conferir`: o código impresso no documento mostra título, protocolo, versão, SHA-256 e quem assinou (nome, cargo, data). É dado que a própria entidade imprimiu no documento. Função `conferir_assinatura` concedida a `anon`, sem acesso a tabela |
| Fora | Página de assinaturas dentro do PDF e QR no PDF; assinatura gov.br e ICP-Brasil (decisão de 08/12/2026: ficam para depois); rascunho de pedido |
| Anexos | Pedido aceita anexo (PDF ou imagem) pelo gancho `app.anexo_ve_pedido` e `app.anexo_pode_pedido` |
| Ligação com a 8a | As funções de anexo e a política da trilha trazem o mesmo texto da 8a e da 8g (a ordem de entrada no `main` não importa) |

## Tarefas

1. Migration `20261220120000_caixa_assinatura.sql`: `pedidos`, `pedido_movimentos`, `assinaturas`; funções `enviar_pedido`, `tratar_pedido`, `pedir_assinatura`, `assinar_documento` (só `service_role`), `recusar_assinatura`, `cancelar_assinatura`, `conferir_assinatura`; RLS e GRANT; trilha; ganchos de anexo.
2. pgTAP `supabase/tests/caixa_assinatura.test.sql` e as 3 tabelas na lista de `acesso_isolamento.test.sql`.
3. `src/lib/caixa/` (esquemas, rótulos, ações), `src/lib/assinatura/`.
4. Telas `/caixa`, `/caixa/novo`, `/caixa/[id]`, `/assinaturas`, `/conferir`; atalho da caixa no alto com contador; item Assinaturas no menu; ficha em PDF do pedido.
5. e2e `tests/e2e/caixa-assinatura.spec.ts`.
6. LGPD: linha nova no mapa de dados.

## Pronto quando

- [ ] pgTAP: só quem recebe trata; devolver exige comentário; concluído não muda; leitura só de quem enviou, recebeu ou é gestor/controle; outra entidade não vê; `assinar_documento` negado a `authenticated`; assinar duas vezes recusa; recusa exige motivo; conferência pública devolve só quem assinou.
- [ ] Vitest dos esquemas; Playwright do fluxo; `npm run tipos`, `lint`, `vitest`, `build`.
