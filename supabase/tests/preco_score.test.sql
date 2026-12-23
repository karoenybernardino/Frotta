-- Etapa 9c: preço pago × ANP e score de motoristas. Tudo fictício, ROLLBACK no fim.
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

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a7','a8','b2','e1']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a7','a8','b2','e1']) p;
insert into public.municipios values ('997', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '997', 'P', 'Prefeitura Fictícia A', '00000000000868', 'AAA', 'ativa'),
  (public.tst_id('0b'), '997', 'C', 'Câmara Fictícia B', '00000000000949', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('a7'), public.tst_id('0a'), 'AAA-0007', 'Pessoa a7', false),
  (public.tst_id('a8'), public.tst_id('0a'), 'AAA-0008', 'Pessoa a8', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a7'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0a'), public.tst_id('a8'), public.tst_id('d1'), 'fiscal_contrato'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.equipe (usuario_id, codigo_acesso, nome, papel, troca_senha_obrigatoria)
values (public.tst_id('e1'), 'FRT-9001', 'Equipe Fictícia', 'implantacao', false);
insert into public.condutores (id, entidade_id, unidade_id, usuario_id, nome, matricula, vinculo, cpf, rg, cnh_numero, cnh_categoria, primeira_habilitacao, cnh_validade)
values (public.tst_id('c9'), public.tst_id('0a'), public.tst_id('d1'), public.tst_id('a7'), 'Motorista Fictício', '123', 'efetivo',
  '52998224725', '123456', '00000000000', 'D', date '2010-01-01', date '2035-01-01');

select table_privs_are('public', 'precos_anp', 'authenticated', array['SELECT'], 'preço da ANP: só leitura direta');
select ok(not has_function_privilege('anon', 'public.' || f, 'execute'), 'anon não executa ' || f)
from unnest(array['importar_precos_anp(jsonb)', 'preco_anp(date, date)', 'score_motoristas(date, date)']) f;

set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.importar_precos_anp('[]')$$, '42501', null, 'cliente não carrega a ANP');
select isnt_empty('select 1 from public.precos_anp', 'cliente lê a ANP');

select public.tst_entrar('e1');
select is(public.importar_precos_anp('[{"data_inicial":"2030-01-06","data_final":"2030-01-12","nivel":"estado","municipio":"CEARA","produto":"GASOLINA COMUM","preco_medio":5.5,"preco_maximo":6}]'), 1, 'equipe carrega');
select is(public.importar_precos_anp('[{"data_inicial":"2030-01-06","data_final":"2030-01-12","nivel":"estado","municipio":"CEARA","produto":"GASOLINA COMUM","preco_medio":5.6,"preco_maximo":6}]'), 1, 'recarrega a mesma semana');
select results_eq($$select preco_medio from public.precos_anp where data_inicial = date '2030-01-06'$$, 'values (5.60::numeric)', 'atualiza, não duplica');
select throws_ok($$select public.importar_precos_anp('[]')$$, 'P0001', 'Envie de 1 a 2000 linhas.', 'vazio recusa');

select public.tst_entrar('a2');
select results_eq('select multas, ocorrencias, atrasos, consumo from public.score_motoristas(date ''2026-01-01'', date ''2026-12-31'')',
  'values (0, 0, 0, 0)', 'gestor vê o condutor sem ocorrências');
select public.tst_entrar('a7');
select results_eq('select condutor_id from public.score_motoristas(date ''2026-01-01'', date ''2026-12-31'')',
  $$values (public.tst_id('c9'))$$, 'motorista vê só a própria linha');
select public.tst_entrar('a3');
select is_empty('select 1 from public.score_motoristas(date ''2026-01-01'', date ''2026-12-31'')', 'responsável de outra secretaria não vê');
select public.tst_entrar('a8');
select is_empty('select 1 from public.score_motoristas(date ''2026-01-01'', date ''2026-12-31'')', 'fiscal não vê score');
select public.tst_entrar('b2');
select is_empty('select 1 from public.score_motoristas(date ''2026-01-01'', date ''2026-12-31'')', 'outra entidade não vê');
select is_empty('select 1 from public.preco_anp(date ''2026-01-01'', date ''2026-12-31'')', 'outra entidade não vê preço pago');

reset role;
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'precos_anp'$$, 'carga da ANP fica na trilha');

select * from finish();
rollback;
