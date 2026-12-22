-- Fiscal sem unidade lê a entidade toda e não escreve. Tudo fictício, ROLLBACK no fim.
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

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a6', 'a7', 'b6']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a6', 'a7', 'b6']) p;
insert into public.municipios values ('987', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '987', 'P', 'Prefeitura Fictícia A', '00000000002709', 'FIA', 'ativa'),
  (public.tst_id('0b'), '987', 'C', 'Câmara Fictícia B', '00000000002881', 'FIB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Controle');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a6'), public.tst_id('0a'), 'FIA-0006', 'Pessoa a6', false),
  (public.tst_id('a7'), public.tst_id('0a'), 'FIA-0007', 'Pessoa a7', false),
  (public.tst_id('b6'), public.tst_id('0b'), 'FIB-0006', 'Pessoa b6', false);
select lives_ok($$insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a6'), null, 'fiscal_contrato'),
  (public.tst_id('0a'), public.tst_id('a7'), public.tst_id('d1'), 'fiscal_contrato'),
  (public.tst_id('0b'), public.tst_id('b6'), null, 'fiscal_contrato')$$, 'fiscal com e sem unidade');
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro)
  values (public.tst_id('c0'), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', date '2026-01-02', 100);

set local role authenticated;
select public.tst_entrar('a6');
select isnt_empty('select 1 from public.veiculos', 'fiscal sem unidade vê o veículo');
select throws_ok($$insert into public.leituras (entidade_id, veiculo_id, data, odometro) values (public.tst_id('0a'), public.tst_id('c0'), date '2026-02-01', 200)$$,
  '42501', null, 'e não grava');
select public.tst_entrar('a7');
select is_empty('select 1 from public.veiculos', 'fiscal de unidade sem o veículo não vê');
select public.tst_entrar('b6');
select is_empty('select 1 from public.veiculos', 'fiscal de outra entidade não vê');
reset role;
select is((select count(*)::integer from pg_policies where schemaname = 'public' and policyname like '%\_le\_fiscal' and cmd = 'SELECT'),
  8, 'oito tabelas, só leitura');

select * from finish();
rollback;
