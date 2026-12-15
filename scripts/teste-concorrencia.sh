#!/usr/bin/env bash
# Prova da Etapa 4a: dois lançamentos ao mesmo tempo não furam a trava do hodômetro.
# O pgTAP roda numa conexão só e não consegue provar isto. Aqui são duas conexões do psql.
# Deixa dados fictícios no banco: rode só em banco descartável (o CI, depois de `supabase test db`).
set -euo pipefail
URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
PASTA="$(mktemp -d)"
trap 'rm -rf "$PASTA"' EXIT
sql() { psql "$URL" -X -q -t -A -v ON_ERROR_STOP=1 "$@"; }

ID() { echo "00000000-0000-0000-0000-0000000000$1"; }
ANO=$(sql -c "select extract(year from now() at time zone 'America/Fortaleza')::int - 1")

sql <<SQL
insert into auth.users (id, email) values ('$(ID a2)', 'concorrencia@exemplo.test');
insert into auth.sessions (id, user_id) values ('$(ID a2)', '$(ID a2)');
insert into public.municipios values ('989', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao)
  values ('$(ID 0a)', '989', 'P', 'Prefeitura Fictícia', '00000000000919', 'CON', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values ('$(ID 0a)', 'combustivel', true, 'teste');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
  values ('$(ID a2)', '$(ID 0a)', 'CON-0002', 'Pessoa fictícia', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values ('$(ID 0a)', '$(ID a2)', null, 'gestor_geral');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome) values ('$(ID e0)', '$(ID 0a)', $ANO, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome) values ('$(ID f1)', '$(ID 0a)', '$(ID e0)', '1001', 'Hospital');
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome)
  values ('$(ID b1)', '$(ID 0a)', 'posto', '1', '00000000000191', 'Posto Fictício');
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro)
  select ('$(ID c0)'::uuid), '$(ID 0a)', 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', make_date($ANO, 1, 2), 100
  union all select ('$(ID c1)'::uuid), '$(ID 0a)', 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', make_date($ANO, 1, 2), 100;
insert into public.destinacoes (entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
  select '$(ID 0a)', v, '$(ID f1)', $ANO, make_date($ANO, 1, 10), 100, '2', $ANO * 100 + 1 from unnest(array['$(ID c0)'::uuid, '$(ID c1)'::uuid]) v;
SQL

# Uma conexão: entra como o gestor, lança e segura a transação por $4 segundos antes do commit.
lancar() { # veículo mês-dia hodômetro espera
  cat <<SQL
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"$(ID a2)","role":"authenticated","session_id":"$(ID a2)","aal":"aal2"}', true);
select public.lancar_abastecimento('$1', make_date($ANO, $2, $3), null, $4, 'D', '1', 40, 5.00, 200.00, '1',
  '$(ID b1)', '52998224725', 'Servidor Fictício', '', '{}');
select pg_sleep($5);
commit;
SQL
}

corrida() { # nome veículo; A e B como "mês dia km"
  local nome="$1" veiculo="$2"; shift 2
  lancar "$veiculo" $1 $2 $3 3 | psql "$URL" -X -q -v ON_ERROR_STOP=1 >"$PASTA/$nome-a.txt" 2>&1 &
  local a=$!
  sleep 1
  # Esta espera a primeira terminar: a linha do veículo está travada.
  lancar "$veiculo" $4 $5 $6 0 | psql "$URL" -X -q -v ON_ERROR_STOP=1 >"$PASTA/$nome-b.txt" 2>&1 || true
  wait "$a" || true
  local linhas erros
  linhas=$(sql -c "select count(*) from public.abastecimentos where veiculo_id = '$veiculo'")
  erros=$(cat "$PASTA/$nome-a.txt" "$PASTA/$nome-b.txt" | grep -c "ERROR" || true)
  echo "$nome: $linhas lançamento(s) gravado(s), $erros recusa(s)"
  if [ "$linhas" != "1" ] || [ "$erros" != "1" ]; then
    echo "FALHOU: $nome devia gravar exatamente um e recusar o outro." >&2
    cat "$PASTA/$nome-a.txt" "$PASTA/$nome-b.txt" >&2
    exit 1
  fi
}

# 1. Mesmo dia e mesmo hodômetro: o segundo vê o primeiro e recusa.
corrida mesmo-dia "$(ID c0)" 3 5 500  3 5 500
# 2. Dias diferentes e hodômetros em ordem inversa: sem a trava, os dois entrariam e o hodômetro andaria para trás.
corrida em-ordem-inversa "$(ID c1)" 3 5 500  3 6 400
echo "Concorrência: ok"
