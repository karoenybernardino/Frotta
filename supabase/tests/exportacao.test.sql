-- Etapa 9e e 7a: exportação na trilha. Tudo fictício, ROLLBACK no fim.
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

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2', 'a9']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2', 'a9']) p;
insert into public.municipios values ('994', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '994', 'P', 'Prefeitura Fictícia A', '00000000001400', 'EEA', 'ativa');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'EEA-0002', 'Pessoa a2', false),
  (public.tst_id('a9'), public.tst_id('0a'), 'EEA-0009', 'Pessoa a9', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a9'), null, 'posto');

select function_privs_are('public', 'registrar_exportacao', array['text'], 'anon', array[]::text[], 'anon não chama');
set local role authenticated;
select throws_ok($$select public.registrar_exportacao('frota')$$, '42501', null, 'sem entidade não grava');
select public.tst_entrar('a9');
select throws_ok($$select public.registrar_exportacao('frota')$$, '42501', null, 'posto não grava');
select public.tst_entrar('a2');
select throws_ok($$select public.registrar_exportacao('texto livre')$$, 'P0001', 'Relatório desconhecido.', 'só código de relatório');
select lives_ok($$select public.registrar_exportacao('frota')$$, 'gestor grava');
reset role;
select is((select count(*)::integer from public.auditoria where acao = 'relatorio.exportado'), 1, 'uma linha na trilha');

select * from finish();
rollback;
