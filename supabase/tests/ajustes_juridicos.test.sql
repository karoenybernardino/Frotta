-- Jurídico D: dados públicos, assinatura, revisão da nota, titular, recurso da LAI e registros de acesso. Fictício, ROLLBACK no fim.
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

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a1','a2','a3','a4','b1']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a1','a2','a3','a4','b1']) p;
insert into public.municipios values ('992', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '992', 'P', 'Prefeitura Fictícia A', '00000000003150', 'AJA', 'ativa'),
  (public.tst_id('0b'), '992', 'C', 'Câmara Fictícia B', '00000000003230', 'AJB', 'ativa');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a1'), public.tst_id('0a'), 'AJA-0001', 'Pessoa a1', false),
  (public.tst_id('a2'), public.tst_id('0a'), 'AJA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AJA-0003', 'Pessoa a3', false),
  (public.tst_id('a4'), public.tst_id('0a'), 'AJA-0004', 'Pessoa a4', false),
  (public.tst_id('b1'), public.tst_id('0b'), 'AJB-0001', 'Pessoa b1', false);
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Saúde');
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a1'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), null, 'controle_interno'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0b'), public.tst_id('b1'), null, 'gestor_geral');
insert into public.condutores (id, entidade_id, unidade_id, usuario_id, nome, matricula, vinculo, cpf, rg, cnh_numero, cnh_categoria, primeira_habilitacao, cnh_validade)
values (public.tst_id('c1'), public.tst_id('0a'), public.tst_id('d1'), public.tst_id('a4'), 'Motorista Fictício', '1001', 'efetivo', '52998224725', '1234567', '12345678900', 'B', date '2015-01-01', current_date + 100);

select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta') from unnest(array['entidade_publico', 'revisoes_score', 'recursos_lai']) t;
select table_privs_are('public', t, 'anon', array[]::text[], t || ': anon sem privilégio') from unnest(array['entidade_publico', 'revisoes_score', 'recursos_lai']) t;
select ok(not has_function_privilege('anon', 'public.' || f, 'execute'), 'anon não executa ' || f)
from unnest(array['salvar_dados_publicos(text, text, text, date)', 'pedir_revisao_score(text)', 'responder_revisao_score(uuid, text)',
  'registrar_recurso_lai(uuid, date, date, text, text)', 'decidir_recurso_lai(uuid, text, text)']) f;

set local role authenticated;
-- Revisão da nota
select public.tst_entrar('a2');
select throws_ok($$select public.pedir_revisao_score('Não concordo com os pontos.')$$, '42501', null, 'só o motorista pede');
select public.tst_entrar('a4');
select lives_ok($$select public.pedir_revisao_score('Não concordo com os pontos.')$$, 'motorista pede');
select throws_ok($$select public.pedir_revisao_score('Não concordo com os pontos.')$$, 'P0001', null, 'um por vez');
select throws_ok($$select public.responder_revisao_score((select id from public.revisoes_score), 'Conferi os lançamentos.')$$, '42501', null, 'motorista não responde');
select public.tst_entrar('a2');
select lives_ok($$select public.responder_revisao_score((select id from public.revisoes_score), 'Conferi os lançamentos do período.')$$, 'gestor responde');
select public.tst_entrar('a4');
select is((select resposta from public.revisoes_score), 'Conferi os lançamentos do período.', 'motorista vê a resposta');

-- Titular
select public.tst_entrar('a1');
select lives_ok(format($$select public.registrar_pedido_titular('Titular Fictício', %L, app.hoje())$$, t), 'aceita ' || t)
from unnest(array['confirmacao', 'bloqueio', 'compartilhamento', 'oposicao', 'revisao']) t;

-- Recurso da LAI
select public.tst_entrar('a2');
select lives_ok($$select public.registrar_pedido_lai('Cidadão Fictício', 'esic', 'cidadao@exemplo.test', 'Gastos com combustível', 'Total gasto por secretaria em 2026.', app.hoje())$$, 'pedido');
select throws_ok($$select public.responder_pedido_lai((select id from public.pedidos_lai), 'negado', 'Não é possível atender o pedido.', 'Art. 31')$$, 'P0001', null, 'sem autoridade cadastrada não nega');
select throws_ok($$select public.salvar_dados_publicos('https://exemplo.test', 'Prefeito Fictício', '', null)$$, '42501', null, 'só o administrador cadastra');
select public.tst_entrar('a1');
select throws_ok($$select public.salvar_dados_publicos('javascript:alert(1)', '', '', null)$$, 'P0001', null, 'endereço precisa ser http');
select lives_ok($$select public.salvar_dados_publicos('https://exemplo.test', 'Prefeito Fictício', '', null)$$, 'cadastra');
select public.tst_entrar('a2');
select lives_ok($$select public.responder_pedido_lai((select id from public.pedidos_lai), 'negado', 'Não é possível atender o pedido.', 'Art. 31')$$, 'nega');
select matches((select recurso_aviso from public.pedidos_lai), 'recurso em 10 dias.*Prefeito Fictício', 'a resposta informa o recurso');
select lives_ok($$select public.registrar_recurso_lai((select id from public.pedidos_lai), app.hoje(), app.hoje(), 'Discordo da negativa do pedido.', 'Prefeito Fictício')$$, 'registra o recurso');
select throws_ok($$select public.decidir_recurso_lai((select id from public.recursos_lai), 'atendido', 'Recurso aceito pela autoridade.')$$, 'P0001', 'Quem respondeu ao pedido não pode decidir o recurso.', 'outra pessoa decide');
select public.tst_entrar('a3');
select lives_ok($$select public.decidir_recurso_lai((select id from public.recursos_lai), 'atendido', 'Recurso aceito pela autoridade.')$$, 'controle interno decide');

select public.tst_entrar('b1');
select is_empty('select 1 from public.' || t, 'outra entidade não lê ' || t) from unnest(array['entidade_publico', 'revisoes_score', 'recursos_lai']) t;
reset role;

-- Portal desligado não mostra o endereço
set local role anon;
select is((select public.portal_site_oficial('00000000003150')), null, 'portal desligado');
reset role;
select is((select column_default from information_schema.columns where table_name = 'assinaturas' and column_name = 'tipo'), '''senha''::text', 'assinatura nasce como senha');

-- Registros de acesso (Marco Civil, art. 15): ninguém pela API altera ou apaga, e nenhuma tarefa agendada limpa.
select ok(not has_table_privilege(r, 'public.auditoria', p), r || ' não faz ' || p || ' na trilha')
from unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['DELETE', 'UPDATE']) p;
select is_empty($$select 1 from cron.job where command ilike '%auditoria%'$$, 'nenhuma limpeza agendada na trilha');

select * from finish();
rollback;
