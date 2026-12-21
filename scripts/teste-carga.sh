#!/usr/bin/env bash
# Etapa 7b: carga do maior município com folga, 6.000 abastecimentos por mês durante 24 meses.
# Cada consulta das telas roda como o gestor, com o RLS, e tem 3 segundos (o Supabase corta em 8).
# Deixa dados fictícios no banco: rode só em banco descartável (o CI).
set -euo pipefail
URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"

psql "$URL" -X -q -v ON_ERROR_STOP=1 <<'SQL'
create temp table c (ent uuid, gestor uuid, posto uuid, orgao_cod text);
insert into c values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), '10');
insert into auth.users (id, email) select gestor, 'carga@exemplo.test' from c;
insert into auth.sessions (id, user_id) select gestor, gestor from c;
insert into public.municipios values ('988', 'Município Fictício') on conflict do nothing;
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao)
  select ent, '988', 'P', 'Prefeitura de Carga', '00000000000828', 'CAR', 'ativa' from c;
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) select ent, 'combustivel', true, 'carga' from c;
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) select gestor, ent, 'CAR-0001', 'Pessoa fictícia', false from c;
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) select ent, gestor, null, 'gestor_geral' from c;
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome) select posto, ent, 'posto', '1', '00000000000191', 'Posto Fictício' from c;

create temp table anos as select distinct extract(year from d)::int as ano
  from generate_series(current_date - interval '25 months', current_date, interval '1 month') d;
create temp table orgao as select ano, gen_random_uuid() as id, gen_random_uuid() as uo from anos;
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome) select o.id, c.ent, o.ano, c.orgao_cod, 'Órgão Fictício' from orgao o, c;
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome) select o.uo, c.ent, o.id, '1001', 'Unidade Fictícia' from orgao o, c;

-- 200 veículos, um abastecimento por dia cada: 6.000 por mês.
create temp table v as select gen_random_uuid() as id from generate_series(1, 200);
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro)
  select v.id, c.ent, 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', (current_date - interval '25 months')::date, 100 from v, c;
create temp table dest as select v.id as veiculo, o.ano, gen_random_uuid() as id, o.uo from v, orgao o;
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
  select d.id, c.ent, d.veiculo, d.uo, d.ano, make_date(d.ano, 1, 2), 100, '2', d.ano * 100 + 1 from dest d, c;

insert into public.abastecimentos (entidade_id, veiculo_id, destinacao_id, fornecedor_id, data, odometro, combustivel, unidade_medida,
  quantidade, preco_unitario, valor_total, tipo_pagamento, cpf_responsavel, nome_responsavel, empenho, referencia)
  select c.ent, d.veiculo, d.id, c.posto, dia::date, 100 + (row_number() over (partition by d.veiculo order by dia))::int * 40, 'D', '1',
    40, 5.00, 200.00, '1', '52998224725', 'Servidor Fictício', 'E' || to_char(dia, 'MM'), to_char(dia, 'YYYYMM')::int
  from c, dest d, generate_series(current_date - interval '24 months', current_date, interval '1 day') dia
  where d.ano = extract(year from dia)::int;
analyze;

select count(*) as abastecimentos from public.abastecimentos a, c where a.entidade_id = c.ent;
select set_config('carga.claims', json_build_object('sub', gestor, 'role', 'authenticated', 'session_id', gestor, 'aal', 'aal2')::text, false) is not null as pronto from c;

set role authenticated;
select set_config('request.jwt.claims', current_setting('carga.claims'), false) is not null as entrou;
set statement_timeout = '3s';
\timing on
\echo 'consumo do mês (início e relatório de abastecimento)'
select count(*) from public.consumo_veiculo_mes where referencia = to_char(current_date - interval '1 month', 'YYYYMM')::int;
\echo 'situação da frota'
select count(*) from public.veiculos_situacao;
\echo 'custo por veículo no ano'
select count(*) from public.custos_veiculos((current_date - interval '12 months')::date, current_date);
\echo 'lista de abastecimentos'
select count(*) from (select * from public.abastecimentos order by data desc limit 50) x;
\echo 'alertas dos últimos 90 dias'
select count(*) from (select id from public.abastecimentos where cancelado_em is null and alertas <> '{}' and data >= current_date - 90 order by data desc limit 500) x;
\echo 'arquivo do SIM: última página do mês'
select count(*) from (select a.*, f.nome from public.abastecimentos a join public.fornecedores f on f.id = a.fornecedor_id
  where a.referencia = to_char(current_date - interval '1 month', 'YYYYMM')::int and a.cancelado_em is null order by a.data, a.odometro limit 1000 offset 5000) x;
\echo 'gasto por empenho: última página de um mês'
select count(*) from (select fornecedor_id, empenho, valor_total from public.abastecimentos
  where cancelado_em is null and data between date_trunc('month', current_date - interval '1 month') and date_trunc('month', current_date) - interval '1 day'
  order by data, id limit 1000 offset 5000) x;
\echo 'trilha: total e primeira página'
select count(*) from public.auditoria;
select count(*) from (select * from public.auditoria order by criado_em desc limit 50) x;
SQL
echo "Carga: todas as consultas dentro de 3 segundos."
