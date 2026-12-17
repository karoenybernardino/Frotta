-- Etapa 8g: suporte, pedido de acesso, comunicados e faturamento. Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', 'aal2')::text, true);
$$;
grant execute on function public.tst_id(text), public.tst_entrar(text) to authenticated;

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array[
  'public.abrir_chamado(text, text, text, text)', 'public.enviar_mensagem(uuid, text)', 'public.encerrar_chamado(uuid, text)',
  'public.pedir_acesso_suporte(uuid, text, integer)', 'public.decidir_acesso_suporte(uuid, boolean)',
  'public.cancelar_pedido_acesso(uuid)', 'public.enviar_comunicado(text, text, text, uuid)',
  'public.marcar_comunicado_lido(uuid)', 'public.emitir_fatura(uuid, integer, text, numeric, date)',
  'public.registrar_recebimento(uuid, date)', 'public.cancelar_fatura(uuid, text)',
  'public.envios_por_cliente(integer)', 'public.painel_equipe()']) f;
select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta')
from unnest(array['chamados', 'chamado_mensagens', 'pedidos_acesso', 'comunicados', 'comunicado_leituras', 'faturas']) t;

-- e1 administrador da equipe, e3 suporte, e4 financeiro; a1 administrador, a2 gestor, a3 responsável (A); b2 gestor (B).
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['e1','e3','e4','a1','a2','a3','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['e1','e3','e4','a1','a2','a3','b2']) p;
insert into public.municipios values ('993', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '993', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '993', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Saúde');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a1'), public.tst_id('0a'), 'AAA-0001', 'Pessoa a1', false),
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a1'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.equipe (usuario_id, codigo_acesso, nome, papel, troca_senha_obrigatoria) values
  (public.tst_id('e1'), 'FRT-0001', 'Equipe Um', 'administrador', false),
  (public.tst_id('e3'), 'FRT-0003', 'Equipe Três', 'suporte', false),
  (public.tst_id('e4'), 'FRT-0004', 'Equipe Quatro', 'financeiro', false);

create temp table ids (nome text primary key, id uuid);
grant all on ids to authenticated;
set local role authenticated;

-- Chamado: o cliente abre, a equipe responde, outro cliente não vê.
select public.tst_entrar('a3');
select lives_ok($$insert into ids select 'c1', public.abrir_chamado('sim', 'normal', 'Erro no envio', 'Não consigo enviar o mês.')$$, 'responsável abre chamado');
select throws_ok($$select public.abrir_chamado('inexistente', 'normal', 'Erro', 'Texto')$$, '23514', null, 'tema fora da lista não passa');
select is((select count(*)::int from public.chamados), 1, 'responsável vê o próprio chamado');
select public.tst_entrar('a2');
select is((select count(*)::int from public.chamados), 0, 'gestor não vê chamado de outra pessoa');
select public.tst_entrar('a1');
select is((select count(*)::int from public.chamados), 1, 'administrador do cliente vê os chamados da entidade');
select public.tst_entrar('b2');
select is_empty('select 1 from public.chamados', 'outra entidade não vê o chamado');
select is_empty('select 1 from public.chamado_mensagens', 'outra entidade não vê a conversa');
select throws_ok($$select public.enviar_mensagem((select id from ids where nome = 'c1'), 'Intruso')$$, '42501', null, 'outra entidade não escreve na conversa');

select public.tst_entrar('e4');
select throws_ok($$select public.enviar_mensagem((select id from ids where nome = 'c1'), 'Oi')$$, '42501', null, 'financeiro não responde suporte');
select public.tst_entrar('e3');
select lives_ok($$select public.enviar_mensagem((select id from ids where nome = 'c1'), 'Vamos olhar.')$$, 'suporte responde');
select is((select situacao from public.chamados), 'respondido', 'chamado fica respondido');
select is((select count(*)::int from public.chamado_mensagens where da_equipe), 1, 'a mensagem é marcada como da equipe');
select public.tst_entrar('a3');
select lives_ok($$select public.enviar_mensagem((select id from ids where nome = 'c1'), 'Obrigado.')$$, 'cliente responde de volta');
select is((select situacao from public.chamados), 'aberto', 'a resposta do cliente reabre a fila');
select throws_ok($$update public.chamados set situacao = 'encerrado'$$, '42501', null, 'não altera chamado direto');

-- Pedido de acesso: a equipe pede, só o administrador do cliente decide.
select public.tst_entrar('e3');
select lives_ok($$insert into ids select 'p1', public.pedir_acesso_suporte((select id from ids where nome = 'c1'), 'Ver o envio travado', 4)$$, 'suporte pede acesso');
select throws_ok($$select public.pedir_acesso_suporte((select id from ids where nome = 'c1'), 'Outra vez', 1)$$, 'P0001', null, 'dois pedidos abertos no mesmo chamado não passam');
select public.tst_entrar('e1');
select is(app.suporte_liberado(public.tst_id('0a')), false, 'nada abre antes de autorizar');
select public.tst_entrar('e3');
select public.tst_entrar('a2');
select throws_ok($$select public.decidir_acesso_suporte((select id from ids where nome = 'p1'), true)$$, '42501', null, 'gestor não autoriza o acesso');
select is_empty('select 1 from public.pedidos_acesso', 'gestor não vê pedido de acesso');
select public.tst_entrar('a1');
select is((select count(*)::int from public.pedidos_acesso), 1, 'administrador vê o pedido');
select lives_ok($$select public.decidir_acesso_suporte((select id from ids where nome = 'p1'), true)$$, 'administrador autoriza');
-- Só quem a equipe marcou para ver cliente (aqui, o administrador) usa a autorização.
select public.tst_entrar('e1');
select is(app.suporte_liberado(public.tst_id('0a')), true, 'depois de autorizar, o acesso abre');
select public.tst_entrar('e3');
select is(app.suporte_liberado(public.tst_id('0a')), false, 'suporte sem marca de ver clientes continua sem acesso');
select throws_ok($$select public.decidir_acesso_suporte((select id from ids where nome = 'p1'), true)$$, '42501', null, 'equipe não decide o próprio pedido');
select public.tst_entrar('a1');
select throws_ok($$select public.decidir_acesso_suporte((select id from ids where nome = 'p1'), false)$$, 'P0001', null, 'pedido respondido não se decide de novo');

-- Encerrar: quem abriu, ou a equipe de suporte.
select throws_ok($$select public.encerrar_chamado((select id from ids where nome = 'c1'), 'Reenviado e aceito.')$$, '42501', null, 'administrador que não abriu não encerra');
select public.tst_entrar('a3');
select lives_ok($$select public.encerrar_chamado((select id from ids where nome = 'c1'), 'Reenviado e aceito.')$$, 'quem abriu encerra');
select throws_ok($$select public.enviar_mensagem((select id from ids where nome = 'c1'), 'Mais uma')$$, 'P0001', 'Este chamado já foi encerrado. Abra um chamado novo.', 'chamado encerrado não recebe mensagem');

-- Comunicados: um para todos os ativos, um só para B.
select public.tst_entrar('a3');
select throws_ok($$select public.enviar_comunicado('Aviso', 'outro', 'Mensagem de teste longa', null)$$, '42501', null, 'cliente não envia comunicado');
select public.tst_entrar('e4');
select lives_ok($$insert into ids select 'm1', public.enviar_comunicado('Manutenção sábado', 'manutencao', 'O sistema fica fora do ar no sábado cedo.', null)$$, 'equipe envia comunicado a todos');
select lives_ok($$insert into ids select 'm2', public.enviar_comunicado('Só para a Câmara', 'outro', 'Mensagem só para a Câmara B.', public.tst_id('0b'))$$, 'equipe envia comunicado a um cliente');
select is((select count(*)::int from public.comunicado_leituras), 3, 'há três destinatários no total');
select public.tst_entrar('a3');
select is((select count(*)::int from public.comunicados), 1, 'cliente A vê só o comunicado que recebeu');
select is_empty('select 1 from public.comunicado_leituras where entidade_id <> public.tst_id(''0a'')', 'cliente A não vê leitura de outro');
select lives_ok($$select public.marcar_comunicado_lido((select id from ids where nome = 'm1'))$$, 'cliente marca como lido');
select is((select lido_por from public.comunicado_leituras where entidade_id = public.tst_id('0a')), public.tst_id('a3'), 'a leitura guarda quem leu');
select public.tst_entrar('b2');
select is((select count(*)::int from public.comunicados), 2, 'cliente B vê os dois');
select public.tst_entrar('e3');
select is((select count(*)::int from public.comunicado_leituras where lido_em is not null), 1, 'a equipe vê quantos leram');

-- Faturamento: só financeiro e administrador.
select public.tst_entrar('e3');
select throws_ok($$select public.emitir_fatura(public.tst_id('0a'), 202611, 'NF-1', 100, current_date)$$, '42501', null, 'suporte não emite fatura');
select is_empty('select 1 from public.faturas', 'suporte não lê faturas');
select public.tst_entrar('e4');
select lives_ok($$insert into ids select 'f1', public.emitir_fatura(public.tst_id('0a'), 202611, 'NF-1', 100, current_date - 5)$$, 'financeiro emite fatura');
select throws_ok($$select public.emitir_fatura(public.tst_id('0a'), 202611, 'NF-2', 100, current_date)$$, 'P0001', 'Este cliente já tem fatura para esta competência.', 'não emite duas no mesmo mês');
select throws_ok($$select public.emitir_fatura(public.tst_id('0a'), 202613, 'NF-3', 100, current_date)$$, '23514', null, 'competência inválida não passa');
select throws_ok($$select public.registrar_recebimento((select id from ids where nome = 'f1'), current_date + 1)$$, 'P0001', null, 'recebimento futuro não passa');
select is((public.painel_equipe() ->> 'faturas_atrasadas')::int, 1, 'o painel conta a fatura em atraso');
select lives_ok($$select public.registrar_recebimento((select id from ids where nome = 'f1'), current_date)$$, 'financeiro registra o recebimento');
select throws_ok($$select public.cancelar_fatura((select id from ids where nome = 'f1'), 'Emitida por engano.')$$, 'P0001', null, 'fatura paga não se cancela');
select throws_ok($$update public.faturas set valor = 1$$, '42501', null, 'fatura não muda direto');
select public.tst_entrar('a1');
select is_empty('select 1 from public.faturas', 'cliente não lê faturas');
select throws_ok($$select public.painel_equipe()$$, '42501', null, 'cliente não abre o painel');
select throws_ok($$select * from public.envios_por_cliente(202611)$$, '42501', null, 'cliente não vê envios de outros');

-- Envios: só a situação.
select public.tst_entrar('e3');
select is((select count(*)::int from public.envios_por_cliente(202611)), 2, 'envios listam os clientes ativos');
select is((public.painel_equipe() ->> 'chamados_abertos')::int, 0, 'o painel não conta chamado encerrado');

-- Trilha de auditoria sem texto livre.
reset role;
select is((select count(*)::int from public.auditoria where alvo_tabela = 'chamado_mensagens' and depois ? 'texto'), 0, 'a trilha não guarda o texto da conversa');
select ok(exists (select 1 from public.auditoria where alvo_tabela = 'faturas' and acao = 'faturas.update'), 'a trilha registra o recebimento');

select * from finish();
rollback;
