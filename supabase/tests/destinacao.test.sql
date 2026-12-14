-- Destinação, baixa e virada (Etapa 3d): cada trava. Tudo fictício, ROLLBACK no fim.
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
from unnest(array['public.destinar(uuid, uuid, date, integer, text, boolean)',
  'public.dar_baixa(uuid, date, text, integer, uuid, text)', 'public.virar_exercicio(integer, jsonb)']) f;

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','b2']) p;
insert into public.municipios values ('992', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '992', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '992', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Saúde');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
-- Ano passado em relação a hoje, para a virada valer em qualquer data.
create function public.tst_ano() returns integer language sql stable as
  $$ select extract(year from now() at time zone 'America/Fortaleza')::integer - 1 $$;
grant execute on function public.tst_ano() to authenticated;
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome)
values (public.tst_id('e0'), public.tst_id('0a'), public.tst_ano(), '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome)
select public.tst_id(x.id), public.tst_id('0a'), public.tst_id('e0'), x.c, x.n
from (values ('f1', '1001', 'Hospital'), ('f2', '1002', 'Atenção Básica')) x(id, c, n);
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro)
select public.tst_id(x.id), public.tst_id('0a'), 'Marca', 'Modelo', 2024, 2024, 'D', 'Z', x.v, make_date(public.tst_ano(), 1, 2), 100
from (values ('c1', 'P'), ('c2', 'L')) x(id, v);

create function public.tst_destinar(p_veiculo text, p_uo text, p_km integer, p_rateio boolean default false) returns uuid language sql as $$
  select public.destinar(public.tst_id(p_veiculo), public.tst_id(p_uo), make_date(public.tst_ano(), 2, 1), p_km, '2', p_rateio)
$$;
create function public.tst_baixa(p_veiculo text, p_motivo text, p_km integer, p_uo text default null) returns void language sql as $$
  select public.dar_baixa(
    (select d.id from public.destinacoes d where d.veiculo_id = public.tst_id(p_veiculo)
       and not exists (select 1 from public.baixas b where b.destinacao_id = d.id) order by d.data_inclusao, d.criado_em limit 1),
    make_date(public.tst_ano(), 3, 1), p_motivo, p_km, public.tst_id(p_uo))
$$;
grant execute on function public.tst_destinar(text, text, integer, boolean), public.tst_baixa(text, text, integer, text) to authenticated;

set local role authenticated;
select public.tst_entrar('a3');
select throws_ok($$select public.tst_destinar('c1', 'f1', 100)$$, '42501', null, 'responsável não destina');
select public.tst_entrar('b2');
select throws_ok($$select public.tst_destinar('c1', 'f1', 100)$$, '42501', null, 'outra entidade não destina');

select public.tst_entrar('a2');
select throws_ok($$select public.tst_destinar('c1', 'f1', 99)$$, 'P0001', null, 'hodômetro menor que o do cadastro');
select lives_ok($$select public.tst_destinar('c1', 'f1', 100)$$, 'destina no limite do hodômetro');
select throws_ok($$select public.tst_destinar('c1', 'f2', 100)$$, 'P0001', null, 'já tem destinação ativa');
select throws_ok($$select public.tst_destinar('c1', 'f1', 100, true)$$, 'P0001', null, 'rateio só em outra unidade');
select throws_ok($$select public.tst_baixa('c1', '1', 100)$$, 'P0001', null, 'fim de locação só para locado');
select throws_ok($$select public.tst_baixa('c1', '2', 100)$$, 'P0001', null, 'mudança de unidade pede a nova');
select throws_ok($$select public.tst_baixa('c1', '2', 100, 'f1')$$, 'P0001', null, 'e que seja outra');
select throws_ok($$select public.tst_baixa('c1', '5', 99)$$, 'P0001', null, 'hodômetro da baixa');
select lives_ok($$select public.tst_baixa('c1', '2', 500, 'f2')$$, 'muda de unidade');
select results_eq($$select count(*)::int, count(b.id)::int from public.destinacoes d
  left join public.baixas b on b.destinacao_id = d.id where d.veiculo_id = public.tst_id('c1')$$,
  $$values (2, 1)$$, 'baixa e nova destinação juntas');

select lives_ok($$select public.tst_destinar('c2', 'f1', 100)$$, 'locado na primeira');
select lives_ok($$select public.tst_destinar('c2', 'f2', 100, true)$$, 'rateio na segunda');
select lives_ok($$select public.tst_baixa('c2', '1', 200)$$, 'fim da locação');
select results_eq($$select count(*)::int from public.baixas where veiculo_id = public.tst_id('c2')$$, array[2], 'encerra as duas');

select throws_ok($$select public.virar_exercicio(public.tst_ano() + 1, '[]')$$, 'P0001', null, 'virada exige o hodômetro');
select throws_ok($$select public.virar_exercicio(public.tst_ano() + 2, '[]')$$, 'P0001', null, 'ano que não chegou');
select is(public.virar_exercicio(public.tst_ano() + 1,
  (select jsonb_agg(jsonb_build_object('destinacao_id', d.id, 'odometro', 600)) from public.destinacoes d
   where not exists (select 1 from public.baixas b where b.destinacao_id = d.id))), 1, 'só a ativa vira');
select is(public.virar_exercicio(public.tst_ano() + 1, '[]'), 0, 'repetir não duplica');
select results_eq($$select referencia, odometro from public.destinacoes where exercicio = public.tst_ano() + 1$$,
  $$select (public.tst_ano() + 1) * 100 + 1, 600$$, 'vai na remessa de janeiro');
select results_eq($$select count(*)::int from public.orgaos$$, array[2], 'copia o órgão para o ano novo');

select * from finish();
rollback;
