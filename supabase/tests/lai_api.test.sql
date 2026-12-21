-- Etapa 9d: LAI, titulares, chaves de API e exportação. Tudo fictício, ROLLBACK no fim.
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

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a1','a2','a5','b1','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a1','a2','a5','b1','b2']) p;
insert into public.municipios values ('996', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '996', 'P', 'Prefeitura Fictícia A', '00000000001087', 'AAA', 'ativa'),
  (public.tst_id('0b'), '996', 'C', 'Câmara Fictícia B', '00000000001168', 'BBB', 'ativa');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a1'), public.tst_id('0a'), 'AAA-0001', 'Pessoa a1', false),
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a5'), public.tst_id('0a'), 'AAA-0005', 'Pessoa a5', false),
  (public.tst_id('b1'), public.tst_id('0b'), 'BBB-0001', 'Pessoa b1', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a1'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a5'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b1'), null, 'administrador'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, capacidade_tanque)
values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', date '2026-01-02', 100, 60);

select ok(not has_function_privilege('anon', 'public.' || f, 'execute'), 'anon não executa ' || f)
from unnest(array['api_ler(text, text, integer)', 'exportar_dados()', 'criar_chave_api(text, text, text)', 'lgpd_consultas()']) f;
select ok(not has_function_privilege('authenticated', 'public.api_ler(text, text, integer)', 'execute'), 'só o servidor lê pela chave');
select ok(not has_column_privilege('authenticated', 'public.chaves_api', 'hash', 'select'), 'o hash não sai');

set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.registrar_pedido_lai('Cidadão Fictício', 'esic', 'cidadao@exemplo.test', 'Gastos com combustível', 'Total gasto por secretaria em 2026.', date '2026-03-01')$$, 'registra o pedido');
select lives_ok($$select public.prorrogar_pedido_lai((select id from public.pedidos_lai), 'Levantamento em várias secretarias.')$$, 'prorroga');
select throws_ok($$select public.prorrogar_pedido_lai((select id from public.pedidos_lai), 'Levantamento em várias secretarias.')$$, 'P0001', null, 'só uma vez');
select throws_ok($$select public.responder_pedido_lai((select id from public.pedidos_lai), 'negado', 'Não é possível atender o pedido.', '')$$, 'P0001', 'Informe o fundamento legal do que foi negado.', 'negar exige fundamento');
select lives_ok($$select public.responder_pedido_lai((select id from public.pedidos_lai), 'atendido', 'Segue o relatório em anexo.', '')$$, 'responde');
select throws_ok($$select public.exportar_dados()$$, '42501', null, 'gestor não exporta tudo');
select throws_ok($$select public.criar_chave_api('Painel', 'frt_abcd', repeat('a', 64))$$, '42501', null, 'gestor não cria chave');
select public.tst_entrar('b2');
select is_empty('select 1 from public.pedidos_lai', 'outra entidade não lê');

select public.tst_entrar('a5');
select lives_ok($$select public.registrar_pedido_titular('Titular Fictício', 'acesso', date '2026-03-01')$$, 'registra pedido do titular');

select public.tst_entrar('a1');
select lives_ok($$select public.criar_chave_api('Painel da Controladoria', 'frt_abcd', repeat('a', 64))$$, 'cria a chave');
select results_eq($$select count(*)::integer from public.exportar_dados() where tabela = 'veiculos' and jsonb_array_length(dados) = 1$$, 'values (1)', 'exporta o veículo');
select is_empty($$select 1 from public.exportar_dados() where tabela = 'chaves_api'$$, 'chaves ficam fora');
select public.tst_entrar('b1');
select results_eq($$select jsonb_array_length(dados) from public.exportar_dados() where tabela = 'veiculos'$$, 'values (0)', 'outra entidade não leva o veículo');
select is_empty('select id from public.chaves_api', 'nem vê a chave');

reset role;
select is(jsonb_array_length(public.api_ler(repeat('a', 64), 'veiculos')), 1, 'a chave lê os veículos dela');
select is(public.api_ler(repeat('a', 64), 'condutores'), '[]'::jsonb, 'recurso fora da lista não sai');
select is(public.api_ler(repeat('b', 64), 'veiculos'), null, 'chave desconhecida');
update public.chaves_api set revogada_em = now();
select is(public.api_ler(repeat('a', 64), 'veiculos'), null, 'chave revogada');
select isnt_empty($$select 1 from public.auditoria where acao = 'dados.exportados'$$, 'exportação fica na trilha');

select * from finish();
rollback;
