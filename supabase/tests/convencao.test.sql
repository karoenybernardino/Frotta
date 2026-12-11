-- Convenção do banco do FROTTA (plano de desenvolvimento, 5.4 e 7).
-- Parte 1 confere o catálogo inteiro: toda tabela nova cai aqui sem precisar de teste novo.
-- Parte 2 cria objetos de exemplo dentro da transação (o ROLLBACK apaga tudo).
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- Consultas de conferência, reaproveitadas abaixo.
create temp view tabelas_sem_rls as
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;

create temp view tabelas_com_anon as
  select table_name from information_schema.role_table_grants
  where grantee = 'anon' and table_schema = 'public';

create temp view definer_sem_search_path as
  select n.nspname || '.' || p.proname as funcao from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where p.prosecdef and n.nspname in ('public', 'app')
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');

-- Parte 1: o catálogo como está.
select has_schema('app', 'esquema app existe');
select ok(not has_schema_privilege('anon', 'app', 'usage'), 'anon não usa o esquema app');
select is_empty('select * from tabelas_sem_rls', 'toda tabela de public tem RLS ligado');
select is_empty('select * from tabelas_com_anon', 'nenhuma tabela de public dá privilégio a anon');
select is_empty('select * from definer_sem_search_path', 'toda função security definer de public e app fixa o search_path');

-- Parte 2: objetos novos, criados como numa migration futura.
create function public.exemplo_funcao() returns int language sql as $$ select 1 $$;
select ok(not has_function_privilege('anon', 'public.exemplo_funcao()', 'execute'), 'função nova não é executável por anon sem GRANT');
select ok(not has_function_privilege('authenticated', 'public.exemplo_funcao()', 'execute'), 'função nova não é executável por authenticated sem GRANT');

create table public.exemplo_sem_rls (id uuid primary key default gen_random_uuid(), entidade_id uuid not null);
select table_privs_are('public', 'exemplo_sem_rls', 'anon', array[]::text[], 'tabela nova não dá privilégio a anon');
select table_privs_are('public', 'exemplo_sem_rls', 'authenticated', array[]::text[], 'tabela nova não dá privilégio a authenticated');

-- Prova de que a conferência enxerga: a tabela sem RLS aparece na lista.
select results_eq('select relname::text from tabelas_sem_rls', $$ values ('exemplo_sem_rls') $$, 'a conferência acha tabela sem RLS');

create function public.exemplo_definer() returns int language sql security definer as $$ select 1 $$;
select results_eq('select funcao from definer_sem_search_path', $$ values ('public.exemplo_definer') $$, 'a conferência acha security definer sem search_path');

select * from finish();
rollback;
