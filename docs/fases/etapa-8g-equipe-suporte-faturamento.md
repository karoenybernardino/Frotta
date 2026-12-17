# Etapa 8g: área da equipe FROTTA (suporte, envios, painel, faturamento, comunicados)

Telas: E04, E05, E06, E07, E10 e T113 (`docs/telas/`). Branch `etapa-8g`, base `main`.

## O que entra

- **Suporte ao vivo (E04, T113).** O cliente abre chamado (assunto, tema, urgência, texto) e conversa com a equipe. A equipe vê a fila, responde, pede acesso ao ambiente e encerra com "o que resolveu". A conversa se recarrega sozinha a cada 15 segundos (sem biblioteca nova). Protocolo `SUP-0044`.
- **Pedido de acesso.** A equipe pede (motivo e prazo de 1, 4 ou 24 horas). Nada abre até o **administrador do cliente** autorizar na tela do chamado; só então nasce a linha em `autorizacoes_suporte`, a mesma que já vale desde a 2d. Pode recusar. A equipe pode cancelar o pedido.
- **Envios ao SIM (E05).** Por mês, cada cliente ativo: entregue, fechado, em dia ou atrasado (depois do dia 30 do mês seguinte, regra em `src/lib/sim/prazo`). Só a situação; nunca o conteúdo. Função `envios_por_cliente`.
- **Painel (E06).** Clientes ativos, veículos atendidos, chamados abertos e lista "precisa de atenção". Receita e notas em atraso só aparecem para administrador e financeiro. Função `painel_equipe` devolve só contagens e somas.
- **Faturamento (E07).** Registrar nota emitida (cliente, competência, nota fiscal, valor, vencimento), registrar recebimento com data (nunca futura) e cancelar com motivo. "Em atraso" não é guardado: nasce da data. Só administrador e financeiro.
- **Comunicados (E10).** A equipe envia a todos os clientes ativos ou a um. Aparecem na tela de Suporte do cliente, com "marcar como lido". A equipe vê quantos leram.

## Banco

Migration `20261220130000_equipe_suporte_faturamento.sql`: tabelas `chamados`, `chamado_mensagens`, `pedidos_acesso`, `comunicados`, `comunicado_leituras`, `faturas`. RLS em todas; `authenticated` só lê; toda escrita por função `security definer` que confere o papel. Cliente vê o chamado que abriu (o administrador vê todos da entidade); a equipe vê todos; faturas só administrador e financeiro da equipe. Trilha de auditoria em todas, sem o texto livre. A migration não mexe na política `auditoria_frota` (as 8a e 8f já listam estes nomes).

Teste: `supabase/tests/equipe_suporte.test.sql` (isolamento entre entidades, papéis da equipe, pedido de acesso, comunicados, faturas, trilha). As seis tabelas entram na lista de `acesso_isolamento.test.sql`.

## Decisões

- Sem tempo real de verdade: recarga a cada 15 s basta para o volume e não exige serviço novo (regra 4).
- Sem anexo de print no chamado e sem comprovante PDF na fatura nesta parte: o anexo depende do gancho de `app.pode_ver_anexo` que a 8a cria. Entram depois da junção.
- Coluna "Erros" da E05 fica fora: o erro de validação do SIM está no conteúdo do cliente, que a equipe não vê sem autorização.
- Comunicado não vai para a Caixa de entrada (8f) nesta parte; fica na tela de Suporte. Ligar as duas é uma linha depois da junção.

## Ao juntar com 8a e 8f

- `src/ui/Moldura.tsx` (prop `ligacoes`) tem o mesmo texto na 8f; só uma entrada em `src/app/(logado)/layout.tsx` muda: unir `{ caixa: "/caixa", suporte: "/suporte" }`.
- `src/lib/uso/rpc.ts` tem o mesmo texto da 8a.
- Unir a lista de tabelas de `supabase/tests/acesso_isolamento.test.sql`.
