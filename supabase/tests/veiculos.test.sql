-- Veículos, situação e quem vê (Etapa 3b). Tudo fictício, ROLLBACK no fim.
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

select is_empty($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'v'
    and not coalesce(c.reloptions @> array['security_invoker=true'], false)$$, 'toda visão de public usa o RLS de quem consulta');

-- a2 gestor, a3 responsável da secretaria d1, a4 responsável da d2; b2 gestor da Câmara do mesmo município.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','b2']) p;
insert into public.municipios values ('994', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '994', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '994', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('a4'), public.tst_id('0a'), 'AAA-0004', 'Pessoa a4', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome)
values (public.tst_id('e1'), public.tst_id('0a'), 2026, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id)
values (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e1'), '1001', 'Hospital Fictício', public.tst_id('d1'));

create function public.tst_veiculo(p_entidade text, p_renavam text, p_placa text) returns void language sql as $$
  insert into public.veiculos (entidade_id, renavam, placa, chassi, marca, modelo, cor, ano_fabricacao, ano_modelo,
    combustivel, tipo_veiculo, doc_proprietario, nome_proprietario, cidade_emplacamento, uf_emplacamento, vinculacao, data_entrada)
  values (public.tst_id(p_entidade), p_renavam, p_placa, '9BWZZZ377VT004251', 'Marca', 'Modelo', 'Branca', 2025, 2025,
    'D', 'C', '00000000000191', 'Município Fictício', 'Cidade', 'CE', 'P', '2026-01-10');
$$;
grant execute on function public.tst_veiculo(text, text, text) to authenticated;

set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.tst_veiculo('0a', '00000000001', 'AAA1A11')$$, 'gestor cadastra');
reset role;
update public.veiculos set id = public.tst_id('90') where placa = 'AAA1A11';
set local role authenticated;
select results_eq($$select municipio_codigo from public.veiculos where placa = 'AAA1A11'$$, array['994'], 'município vem da entidade');
select results_eq($$select situacao, ultima_leitura from public.veiculos_situacao where placa = 'AAA1A11'$$,
  $$values (null::text, 0)$$, 'sem destinação não tem situação');
select lives_ok($$insert into public.veiculos (entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, medidor)
  values (public.tst_id('0a'), 'Marca', 'Patrol', 2020, 2020, 'D', 'Z', 'P', '2026-01-10', 'h')$$, 'máquina sem RENAVAM');
select throws_ok($$insert into public.veiculos (entidade_id, renavam, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada)
  values (public.tst_id('0a'), '00000000009', 'M', 'M', 2020, 2020, 'D', 'Z', 'P', '2026-01-10')$$, '23514', null, 'com RENAVAM, placa e CRLV são obrigatórios');

select public.tst_entrar('b2');
select throws_ok($$select public.tst_veiculo('0b', '00000000001', 'BBB1B11')$$, '23505', null, 'RENAVAM repetido no município');
select is_empty('select 1 from public.veiculos', 'a Câmara não vê a frota da Prefeitura');
select is_empty('select 1 from public.veiculos_situacao', 'nem pela visão');
select throws_ok($$insert into public.leituras (entidade_id, veiculo_id, data, odometro)
  select public.tst_id('0b'), public.tst_id('90'), '2026-02-01', 10$$, '23503', null, 'não lança leitura em veículo alheio');

-- Destinação pela dona do banco (as funções são da 3d).
reset role;
insert into public.destinacoes (entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
select public.tst_id('0a'), id, public.tst_id('f1'), 2026, '2026-01-12', 100, '2', 202601 from public.veiculos where placa = 'AAA1A11';
set local role authenticated;

select public.tst_entrar('a3');
select results_eq('select placa, situacao, ultima_leitura from public.veiculos_situacao', $$values ('AAA1A11', '1', 100)$$,
  'responsável vê o veículo da sua secretaria');
select throws_ok($$select public.tst_veiculo('0a', '00000000002', 'AAA2A22')$$, '42501', null, 'responsável não cadastra');
select throws_ok($$insert into public.destinacoes (entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
  values (public.tst_id('0a'), public.tst_id('90'), public.tst_id('f1'), 2026, '2026-02-01', 1, '1', 202602)$$, '42501', null, 'destinação não entra direto');

select public.tst_entrar('a4');
select is_empty('select 1 from public.veiculos', 'responsável de outra secretaria não vê');
select is_empty('select 1 from public.destinacoes', 'nem a destinação');
select is_empty('select 1 from public.leituras', 'nem leituras');
select is_empty('select 1 from public.baixas', 'nem baixas');

select * from finish();
rollback;
