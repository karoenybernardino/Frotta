#!/usr/bin/env bash
# Etapa 7b: ensaio de restauração. Copia só os dados, recria o banco pelas migrations e devolve os dados.
# É o caminho de verdade: a estrutura está no Git, o que o backup precisa guardar são as linhas.
# APAGA o banco local: rode só em banco descartável (o CI, depois da carga).
set -euo pipefail
BANCO="supabase_db_frotta"
PASTA="$(mktemp -d)"
trap 'rm -rf "$PASTA"' EXIT
no_banco() { docker exec -i "$BANCO" "$@"; }

# Contagem e soma de conferência de cada tabela.
retrato() {
  no_banco psql -U supabase_admin -d postgres -X -q -t -A -v ON_ERROR_STOP=1 <<'SQL'
select format('select %L, count(*), coalesce(sum(hashtextextended(t::text, 0)), 0) from %I.%I t;', schemaname || '.' || tablename, schemaname, tablename)
from pg_tables where schemaname = 'public' or (schemaname = 'auth' and tablename in ('users', 'sessions', 'identities'))
order by 1 \gexec
SQL
}

retrato >"$PASTA/antes.txt"
no_banco pg_dump -U supabase_admin -d postgres --data-only -n public -t 'public.*' -t auth.users -t auth.identities -t auth.sessions >"$PASTA/dados.sql"
echo "cópia: $(du -h "$PASTA/dados.sql" | cut -f1)"

supabase db reset

# Sem gatilhos nem chaves estrangeiras durante a carga; antes, tira o que as migrations e o seed já puseram.
{
  echo "set session_replication_role = replica;"
  echo "select 'truncate ' || string_agg(format('public.%I', tablename), ', ') from pg_tables where schemaname = 'public' \\gexec"
  cat "$PASTA/dados.sql"
} | no_banco psql -U supabase_admin -d postgres -X -q -o /dev/null -v ON_ERROR_STOP=1

retrato >"$PASTA/depois.txt"
diff "$PASTA/antes.txt" "$PASTA/depois.txt"
echo "Restauração: $(wc -l <"$PASTA/depois.txt") tabelas iguais, linha a linha."
