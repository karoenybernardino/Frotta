-- Convenção do FROTTA para todas as tabelas futuras (portada do LicCONT, 20261108120000):
--   1. Nada novo em public fica acessível pela Data API sem GRANT explícito.
--   2. Funções de vínculo ficam no esquema app, fora da Data API.
-- O vínculo do usuário (entidade, unidade, papel) vem de tabela, na Etapa 2;
-- por isso não há app.prefeitura_atual() como no LicCONT.
-- Prova: supabase/tests/convencao.test.sql.

-- 1. Sem privilégio automático para anon e authenticated em objetos novos de public.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
-- O EXECUTE para PUBLIC é padrão global do Postgres: só sai sem "in schema".
alter default privileges for role postgres
  revoke execute on functions from public;

-- 2. Esquema das funções de vínculo.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated;
