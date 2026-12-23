#!/usr/bin/env bash
# Uso ao mesmo tempo: 5 prefeituras, cada uma com 200 veículos e 12 meses de abastecimentos.
# As 5 consultam e lançam juntas, como o gestor, com o RLS. Falha se passar de 3 segundos,
# se uma enxergar dado de outra ou se algum lançamento se perder. Mede o banco, não o site.
# Deixa dados fictícios no banco: rode só em banco descartável (o CI).
set -euo pipefail
URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
PASTA="$(mktemp -d)"
trap 'rm -rf "$PASTA"' EXIT
sql() { psql "$URL" -X -q -t -A -v ON_ERROR_STOP=1 "$@"; }

CNPJ=(00000000001163 00000000001244 00000000001325 00000000001406 00000000001597)
LETRA=(A B C D E)
RODADAS=10
ent() { echo "55555555-0000-0000-0000-00000000000$1"; }
gestor() { echo "55555555-0000-0000-0000-0000000000a$1"; }
posto() { echo "55555555-0000-0000-0000-0000000000b$1"; }
veiculo() { printf '55555555-%04d-0000-0000-%012d' "$1" "$2"; }
HOJE=$(sql -c "select (now() at time zone 'America/Fortaleza')::date")

echo "Preparando as 5 prefeituras..."
for i in 0 1 2 3 4; do
  sql -v ent="$(ent $i)" -v gestor="$(gestor $i)" -v posto="$(posto $i)" -v cnpj="${CNPJ[$i]}" -v l="${LETRA[$i]}" -v n="$i" -v hoje="$HOJE" <<'SQL'
insert into auth.users (id, email) values (:'gestor', 'uso-' || :'n' || '@exemplo.test');
insert into auth.sessions (id, user_id) values (:'gestor', :'gestor');
insert into public.municipios values ('97' || :'n', 'Município Fictício ' || :'l');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao)
  values (:'ent', '97' || :'n', 'P', 'Prefeitura Fictícia ' || :'l', :'cnpj', 'PF' || :'l', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values (:'ent', 'combustivel', true, 'teste');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
  values (:'gestor', :'ent', 'PF' || :'l' || '-0001', 'Pessoa fictícia', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values (:'ent', :'gestor', null, 'gestor_geral');
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome) values (:'posto', :'ent', 'posto', '1', '00000000000191', 'Posto Fictício');

create temp table anos as select distinct extract(year from d)::int as ano
  from generate_series(:'hoje'::date - interval '13 months', :'hoje'::date, interval '1 month') d;
create temp table orgao as select ano, gen_random_uuid() as id, gen_random_uuid() as uo from anos;
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome) select id, :'ent', ano, '10', 'Órgão Fictício' from orgao;
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome) select uo, :'ent', id, '1001', 'Unidade Fictícia' from orgao;

create temp table v as select format('55555555-%s-0000-0000-%s', lpad(:'n', 4, '0'), lpad(g::text, 12, '0'))::uuid as id from generate_series(1, 200) g;
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro)
  select id, :'ent', 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', (:'hoje'::date - interval '13 months')::date, 100 from v;
create temp table dest as select v.id as veiculo, o.ano, gen_random_uuid() as id, o.uo from v, orgao o;
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
  select id, :'ent', veiculo, uo, ano, make_date(ano, 1, 2), 100, '2', ano * 100 + 1 from dest;

insert into public.abastecimentos (entidade_id, veiculo_id, destinacao_id, fornecedor_id, data, odometro, combustivel, unidade_medida,
  quantidade, preco_unitario, valor_total, tipo_pagamento, cpf_responsavel, nome_responsavel, empenho, referencia)
  select :'ent', d.veiculo, d.id, :'posto', dia::date, 100 + (row_number() over (partition by d.veiculo order by dia))::int * 40, 'D', '1',
    40, 5.00, 200.00, '1', '52998224725', 'Servidor Fictício', 'E' || to_char(dia, 'MM'), to_char(dia, 'YYYYMM')::int
  from dest d, generate_series(:'hoje'::date - interval '12 months', :'hoje'::date - interval '1 day', interval '1 day') dia
  where d.ano = extract(year from dia)::int;
SQL
done
sql -c "analyze"
ESPERADO=$(sql -c "select count(*) from public.abastecimentos where entidade_id = '$(ent 0)'")
echo "Cada prefeitura: $ESPERADO abastecimentos."

# O dia de uma prefeitura: abre as telas e lança um abastecimento, várias vezes.
rotina() { # i
  local i="$1" g; g="$(gestor "$1")"
  echo "set role authenticated;"
  echo "select set_config('request.jwt.claims', '{\"sub\":\"$g\",\"role\":\"authenticated\",\"session_id\":\"$g\",\"aal\":\"aal2\"}', false);"
  echo "set statement_timeout = '3s';"
  for r in $(seq 1 "$RODADAS"); do
    cat <<SQL
select 1 / (count(*) = 0)::int from public.abastecimentos where entidade_id <> '$(ent "$i")';
select 1 / (count(*) = 0)::int from public.veiculos where entidade_id <> '$(ent "$i")';
select 1 / (count(*) = 0)::int from public.auditoria where entidade_id <> '$(ent "$i")';
select 1 / (count(*) = 200)::int from public.veiculos_situacao;
select count(*) from public.consumo_veiculo_mes where referencia = to_char(current_date - interval '1 month', 'YYYYMM')::int;
select count(*) from public.custos_veiculos((current_date - interval '12 months')::date, current_date);
select count(*) from (select * from public.abastecimentos order by data desc limit 50) x;
select count(*) from (select * from public.auditoria order by criado_em desc limit 50) x;
select public.lancar_abastecimento('$(veiculo "$i" "$r")', '$HOJE'::date, null, $((100000 + r)), 'D', '1', 40, 5.00, 200.00, '1',
  '$(posto "$i")', '52998224725', 'Servidor Fictício', 'USO', '{}');
SQL
  done
}

echo "As 5 usando ao mesmo tempo, $RODADAS rodadas cada..."
inicio=$(date +%s)
pids=()
for i in 0 1 2 3 4; do
  rotina $i | psql "$URL" -X -q -t -A -v ON_ERROR_STOP=1 >/dev/null 2>"$PASTA/$i.err" &
  pids+=($!)
done
falhou=0
for i in 0 1 2 3 4; do
  if ! wait "${pids[$i]}"; then
    echo "FALHOU: Prefeitura ${LETRA[$i]}" >&2
    head -20 "$PASTA/$i.err" >&2
    falhou=1
  fi
done
[ "$falhou" = 0 ] || exit 1

for i in 0 1 2 3 4; do
  n=$(sql -c "select count(*) from public.abastecimentos where entidade_id = '$(ent $i)' and empenho = 'USO'")
  [ "$n" = "$RODADAS" ] || { echo "FALHOU: Prefeitura ${LETRA[$i]} gravou $n de $RODADAS lançamentos." >&2; exit 1; }
done
echo "5 prefeituras ao mesmo tempo: ok em $(($(date +%s) - inicio)) s, cada consulta abaixo de 3 s, sem ver dado de outra."
