-- Importação do cartão (Etapa 4c): as mesmas travas, simulação que desfaz e isolamento. Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', 'aal2')::text, true);
$$;
create function public.tst_ano() returns integer language sql stable as
  $$ select extract(year from now() at time zone 'America/Fortaleza')::integer - 1 $$;
grant execute on function public.tst_id(text), public.tst_entrar(text), public.tst_ano() to authenticated;

select ok(not has_function_privilege('anon', 'public.importar_abastecimentos(jsonb, uuid, boolean)', 'execute'), 'anon não executa');
select ok(has_table_privilege('authenticated', 'public.mapeamentos_cartao', 'select') and not has_table_privilege('authenticated', 'public.mapeamentos_cartao', 'delete'), 'GRANT explícito: lê, não apaga');

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','b2']) p;
insert into public.municipios values ('988', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '988', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '988', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values (public.tst_id('0a'), 'combustivel', true, 'contrato');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Saúde');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome) values (public.tst_id('e0'), public.tst_id('0a'), public.tst_ano(), '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id)
  values (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e0'), '1001', 'Hospital', public.tst_id('d1'));
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome) values
  (public.tst_id('b1'), public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício'),
  (public.tst_id('b2'), public.tst_id('0a'), 'administradora', '1', '00000000000272', 'Administradora Fictícia'),
  (public.tst_id('b4'), public.tst_id('0b'), 'administradora', '1', '00000000000434', 'Administradora Alheia');
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, capacidade_tanque)
values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', make_date(public.tst_ano(), 1, 2), 100, 60);
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
values (public.tst_id('d1'), public.tst_id('0a'), public.tst_id('c1'), public.tst_id('f1'), public.tst_ano(),
  make_date(public.tst_ano(), 1, 10), 100, '2', public.tst_ano() * 100 + 1);

create function public.tst_item(p_linha integer, p_mes integer, p_dia integer, p_km integer, p_litros numeric) returns jsonb language sql as $$
  select jsonb_build_object('linha', p_linha, 'veiculo_id', public.tst_id('c1'), 'data', make_date(public.tst_ano(), p_mes, p_dia),
    'hora', null, 'odometro', p_km, 'combustivel', 'D', 'quantidade', p_litros, 'preco', 5.00, 'total', round(p_litros * 5.00, 2),
    'cpf', '52998224725', 'nome', 'Servidor Fictício', 'alertas', '[]'::jsonb)
$$;
-- L1 entra; L2 hodômetro menor; L3 repete L1; L4 acima do tanque; L5 no limite do tanque.
create function public.tst_lote() returns jsonb language sql as $$
  select jsonb_build_array(public.tst_item(1, 3, 1, 100, 40), public.tst_item(2, 3, 2, 90, 40), public.tst_item(3, 3, 1, 100, 40),
    public.tst_item(4, 3, 3, 160, 60.001), public.tst_item(5, 3, 3, 160, 60))
$$;
grant execute on function public.tst_item(integer, integer, integer, integer, numeric), public.tst_lote() to authenticated;

set local role authenticated;
select public.tst_entrar('b2');
select throws_ok($$select public.importar_abastecimentos(public.tst_lote(), public.tst_id('b4'), true)$$, '42501', null, 'outra entidade não importa');
select public.tst_entrar('a3');
select throws_ok($$select public.importar_abastecimentos(public.tst_lote(), public.tst_id('b2'), true)$$, '42501', null, 'responsável não importa');

select public.tst_entrar('a2');
select throws_ok($$select public.importar_abastecimentos(public.tst_lote(), public.tst_id('b1'), true)$$, 'P0001', null, 'o fornecedor precisa ser administradora');
select throws_ok($$select public.importar_abastecimentos(public.tst_lote(), public.tst_id('b4'), true)$$, 'P0001', null, 'e da própria entidade');
select throws_ok($$select public.importar_abastecimentos((select jsonb_agg(public.tst_item(n, 3, 1, 100, 1)) from generate_series(1, 6001) n), public.tst_id('b2'), true)$$,
  'P0001', null, '6.001 linhas passam do limite');
select lives_ok($$select public.importar_abastecimentos((select jsonb_agg(public.tst_item(n, 3, 1, 100, 1)) from generate_series(1, 6000) n), public.tst_id('b2'), false)$$,
  '6.000 linhas, no limite (só simula)');

select results_eq($$select (r ->> 'aceitas')::int, jsonb_array_length(r -> 'recusadas'), (r ->> 'gravado')::boolean
  from (select public.importar_abastecimentos(public.tst_lote(), public.tst_id('b2'), false) r) x$$,
  $$values (2, 3, false)$$, 'simulação: 2 entram, 3 travam');
select is_empty('select 1 from public.abastecimentos', 'a simulação não grava nada');
select results_eq($$select (e ->> 'linha')::int from jsonb_array_elements(
  (public.importar_abastecimentos(public.tst_lote(), public.tst_id('b2'), false)) -> 'recusadas') e order by 1$$,
  $$values (2), (3), (4)$$, 'as linhas que travam: hodômetro menor, repetida e acima do tanque');

select results_eq($$select (r ->> 'aceitas')::int, (r ->> 'gravado')::boolean
  from (select public.importar_abastecimentos(public.tst_lote(), public.tst_id('b2'), true) r) x$$,
  $$values (2, true)$$, 'importa: 2 entram');
select results_eq($$select count(*)::int, count(*) filter (where origem = 'cartao' and tipo_pagamento = '2')::int from public.abastecimentos$$,
  $$values (2, 2)$$, 'gravou 2, como cartão combustível');
select results_eq($$select (r ->> 'aceitas')::int, jsonb_array_length(r -> 'recusadas')
  from (select public.importar_abastecimentos(public.tst_lote(), public.tst_id('b2'), true) r) x$$,
  $$values (0, 5)$$, 'importar de novo não duplica');
select results_eq($$select count(*)::int from public.abastecimentos$$, array[2], 'continua com 2');

select lives_ok($$insert into public.mapeamentos_cartao (entidade_id, fornecedor_id, colunas)
  values (public.tst_id('0a'), public.tst_id('b2'), '{"data": "DATA_TRANS"}')$$, 'gestor guarda o mapa das colunas');
select throws_ok($$insert into public.mapeamentos_cartao (entidade_id, fornecedor_id, colunas)
  values (public.tst_id('0a'), public.tst_id('b4'), '{}')$$, '23503', null, 'não com fornecedor de outra entidade');
select lives_ok($$update public.mapeamentos_cartao set colunas = '{"data": "DT"}'$$, 'e atualiza');
select throws_ok($$delete from public.mapeamentos_cartao$$, '42501', null, 'não apaga');

select public.tst_entrar('a3');
select is_empty('select 1 from public.mapeamentos_cartao', 'responsável não vê o mapa');
select public.tst_entrar('b2');
select is_empty('select 1 from public.mapeamentos_cartao', 'outra entidade não vê o mapa');

select * from finish();
rollback;
