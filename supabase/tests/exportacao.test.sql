-- Etapa 9e: exportação na trilha. Sem sessão de entidade não grava.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
select function_privs_are('public', 'registrar_exportacao', array['text'], 'anon', array[]::text[], 'anon não chama');
set local role authenticated;
select throws_ok($$select public.registrar_exportacao('frota')$$, '42501', null, 'sem entidade não grava');
select * from finish();
rollback;
