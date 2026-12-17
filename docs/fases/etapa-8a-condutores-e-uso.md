# Etapa 8a: condutores e uso dos veículos

**Objetivo:** saber quem pode dirigir e registrar o uso de cada veículo: o pedido, a autorização, a reserva, a escala, a saída e a volta pela garagem, e o mapa diário com o visto de quem usou. Também o termo de transferência entre secretarias.

**Base:** quadros T18, T20, T21, T22, T30 a T36; `docs/requisitos.md` (RF05, RF06); `docs/mapa-de-telas.md`; plano, seção 5.3 (papéis da etapa 8) e 4.2 (termo de transferência na 8a). Modelo: etapas 5 e 6.

**Paralelo:** a 8a anda ao lado da 8f (caixa e assinatura) e da 8g (equipe FROTTA), cada uma na sua branch a partir do `main`. Arquivos que as três tocam: `src/ui/menu.ts`, `src/ui/Moldura.test.tsx`, `supabase/tests/acesso_isolamento.test.sql`, `src/lib/anexos/regras.ts`, `src/lib/documentos/fichas.ts`. Na hora de juntar, as listas se somam (merge, nunca rebase).

## Decisões

| Assunto | Decisão |
|---|---|
| Papéis novos | `solicitante`, `motorista` e `guarda` entram no tipo `papel`, numa migration só para isso (valor novo de tipo não pode ser usado na mesma transação). Pedem unidade e não pedem segundo fator. O administrador já os escolhe na tela de usuários |
| Condutor | `condutores`: secretaria, nome, matrícula, vínculo (efetivo, comissionado, terceirizado), CPF, RG, CNH (número, categoria, primeira habilitação, validade), cursos (escolar, ambulância, coletivo), termo assinado em, login do motorista (opcional, para o app da 8c e para a segregação da garagem) |
| CPF, RG e CNH | Fora do GRANT de leitura: a tabela é lida sem essas colunas. A lista mostra `***.456.789-**` e o final da CNH por colunas geradas. Ver completo passa por `ver_documentos_condutor`, que grava na trilha quem consultou. Nome, CPF, RG e CNH ficam fora do `antes` e `depois` da auditoria |
| CNH | Vencida: o condutor é salvo, mas o banco recusa escala, reserva, aprovação e saída com ele. Vence em até 90 dias: aviso na lista e na ficha |
| Curso | Mostrado na ficha. A trava "veículo que exige curso" fica para quando o veículo tiver esse dado (hoje não tem) |
| Termo de transferência | `transferencias`: veículo, de e para (secretarias), data, definitiva ou temporária (com volta), ato que autoriza, quem recebe (usuário da entidade), hodômetro, combustível, itens, avarias, motivo. Fica "aguardando" até quem recebe confirmar no sistema; aí "concluída". O PDF é o termo. Fotos e o termo assinado vão nos anexos. A nova destinação no SIM continua na tela de destinação (3d): o termo leva até ela |
| Solicitação | `solicitacoes`: número `SOL-0001` por entidade, secretaria, finalidade, saída e volta, origem, percurso, km estimado, justificativa, fora do município, passageiros e nomes, tipo de veículo, responsável no destino, carga, motorista, acessibilidade. O banco calcula se precisa de autorização especial (fora do município, sábado ou domingo, saída antes das 7h ou volta depois das 17h30, no fuso de Fortaleza) |
| Fluxo | Enviada: "em autorização especial" ou "aguardando". O gestor ou o responsável da secretaria autoriza ou nega (justificativa de 15 letras), nunca o próprio pedido. Depois, aprova escolhendo veículo e motorista (vira reserva) ou recusa com motivo. Quem pediu pode cancelar com motivo; a reserva cai junto |
| Nomes dos passageiros | Dado pessoal (paciente, aluno): fora da trilha e lido só por quem pediu, o responsável da secretaria, o gestor e o controle interno |
| Reserva e escala | Uma tabela, `agendamentos`: veículo, motorista, início, fim, destino, finalidade, passageiros, origem (reserva ou solicitação). O banco trava choque de horário do veículo e do motorista (com bloqueio das linhas, dois pedidos ao mesmo tempo não passam) e CNH vencida. T36 é a semana por veículo; T33 é o dia, com troca de motorista |
| Papéis novos e veículos | Solicitante, motorista e guarda têm secretaria no vínculo. Por isso `app.unidades_permitidas` já os inclui: leem os veículos da própria secretaria (quem pede escolhe, quem guarda confere). Escrita continua presa ao papel em cada função. As viagens o motorista vê só as dele |
| Garagem | `viagens`: saída (motorista, hodômetro, hora) e entrada (hodômetro, pernoite). Uma viagem aberta por veículo. Hodômetro não volta: saída ≥ maior entre o cadastro e a última entrada; entrada ≥ saída. O guarda não registra saída de si mesmo (login do condutor). A viagem se liga à reserva ativa do veículo naquele horário. As leituras da garagem não entram nas travas do abastecimento |
| Mapa diário | T34 lê as viagens do veículo no dia, com km rodado e total. O visto é de quem pediu (solicitação da reserva) ou do responsável e gestor, nunca do próprio motorista, e só depois da volta |
| Quem lê | Condutores: gestor, controle interno, guarda e o responsável da secretaria. Solicitações: quem pediu e quem decide. Agenda: toda a entidade (para ver choque). Viagens: gestor, controle interno, guarda, quem vê o veículo e o próprio motorista |
| Quem escreve | Só por funções `security definer`; tabelas com SELECT para `authenticated`. Condutor e transferência: gestor geral. Solicitação: qualquer perfil com secretaria. Decisões: gestor ou responsável da secretaria. Garagem: guarda, responsável ou gestor |
| Anexos e documentos | Donos novos `condutor`, `transferencia` e `solicitacao`. Para não reescrever de novo as funções de anexo a cada parte, elas passam a chamar `app.anexo_ve_<dono>` e `app.anexo_pode_<dono>` quando o dono não é dos antigos; cada parte cria as suas. A política da trilha do gestor já leva os nomes das tabelas da 8a, 8f e 8g |
| Fora desta parte | T07 (treinamento, na 8e); rascunho da solicitação; lugares do veículo (o cadastro não tem); prévia ao vivo da autorização especial no formulário (o banco decide e a ficha mostra); franquia do locado por uso |

## Tarefas

1. Migration `20261220100000_papeis_operacao.sql` (papéis) e `20261220110000_condutores_uso.sql` (tabelas, funções, RLS, anexos); `supabase/tests/condutores_uso.test.sql`; tabelas novas no teste de isolamento.
2. `src/lib/condutores/` e `src/lib/uso/`: esquemas Zod, máscaras, situação da CNH, rótulos; Vitest.
3. Telas: `/condutores` (T20), `/condutores/novo` e `/condutores/[id]/editar` (T22), `/condutores/[id]` (T21); `/transferencias` (T18) e a ficha do termo; `/uso/solicitar` (T30), `/uso/solicitacoes` (T31) e a ficha do pedido, a autorização especial (T32) dentro da ficha do pedido, `/uso/escala` (T33), `/uso/mapa` (T34), `/uso/garagem` (T35), `/uso/reservas` (T36). Itens no menu.
4. Fichas `condutor`, `transferencia` (termo) e `solicitacao` no PDF; categorias de anexo.
5. e2e `tests/e2e/condutores-uso.spec.ts`.

## Pronto quando

- [ ] pgTAP: CPF fora da leitura direta; consulta registrada; só o gestor cadastra; CNH vencida recusa escala, reserva e saída; choque de horário do veículo e do motorista recusa; autorização especial calculada; ninguém autoriza nem aprova o próprio pedido; aprovação cria a reserva e o cancelamento a derruba; guarda não tira o veículo para si; hodômetro menor recusa; duas viagens abertas recusa; visto do motorista recusa; só quem recebe confirma a transferência; outra entidade e anon não leem; sem escrita direta.
- [ ] Vitest: máscaras, situação da CNH, esquemas, número do pedido e do termo.
- [ ] Playwright: condutor cadastrado aparece na lista e na ficha, com CPF escondido; solicitação enviada aparece na fila; telas vazias sem violação de acessibilidade.
- [ ] Tipos, lint, Vitest e build verdes.
