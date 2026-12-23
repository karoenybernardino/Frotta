-- Jurídico C: encarregado, página pública e ciência da política. Tudo fictício, ROLLBACK no fim.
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

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a1','a2','b1']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a1','a2','b1']) p;
insert into public.municipios values ('993', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '993', 'P', 'Prefeitura Fictícia A', '00000000002100', 'PVA', 'ativa'),
  (public.tst_id('0b'), '993', 'C', 'Câmara Fictícia B', '00000000002291', 'PVB', 'ativa');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a1'), public.tst_id('0a'), 'PVA-0001', 'Pessoa a1', false),
  (public.tst_id('a2'), public.tst_id('0a'), 'PVA-0002', 'Pessoa a2', false),
  (public.tst_id('b1'), public.tst_id('0b'), 'PVB-0001', 'Pessoa b1', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a1'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0b'), public.tst_id('b1'), null, 'administrador');

select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta') from unnest(array['encarregados', 'ciencias']) t;
select table_privs_are('public', t, 'anon', array[]::text[], t || ': anon sem privilégio') from unnest(array['encarregados', 'ciencias']) t;
select ok(not has_function_privilege('anon', 'public.salvar_encarregado(text, text, text)', 'execute'), 'anon não cadastra encarregado');
select ok(not has_function_privilege('anon', 'public.registrar_ciencia(text, text)', 'execute'), 'anon não registra ciência');

set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.salvar_encarregado('Pessoa Fictícia', 'dpo@exemplo.test', '88 3000-0000')$$, '42501', null, 'só o administrador');
select public.tst_entrar('a1');
select throws_ok($$select public.salvar_encarregado('Pessoa Fictícia', 'sem-arroba', '88 3000-0000')$$, 'P0001', null, 'e-mail inválido');
select lives_ok($$select public.salvar_encarregado('Pessoa Fictícia', 'dpo@exemplo.test', '88 3000-0000')$$, 'cadastra');
select lives_ok($$select public.registrar_ciencia('politica', '1.0')$$, 'registra a ciência');
select lives_ok($$select public.registrar_ciencia('politica', '1.0')$$, 'repetir não dá erro');
select lives_ok($$select public.registrar_ciencia('politica', '1.1')$$, 'versão nova é outro registro');
select throws_ok($$select public.registrar_ciencia('consentimento', '1.0')$$, '23514', null, 'tipo desconhecido é recusado');
select is((select count(*)::integer from public.ciencias), 2, 'um registro por versão');
select lives_ok($$select public.registrar_ciencia('termos', '0.1')$$, 'registra a ciência dos termos');

select public.tst_entrar('b1');
select is_empty('select 1 from public.encarregados', 'outra entidade não lê o encarregado direto');
select is_empty('select 1 from public.ciencias', 'nem a ciência');
reset role;
select is_empty($$select 1 from public.auditoria where alvo_tabela = 'encarregados' and depois ?| array['nome', 'email', 'telefone']$$, 'a trilha não guarda o contato');

set local role anon;
select is((select public.politica_da_entidade('00000000002100') -> 'encarregado' ->> 'email'), 'dpo@exemplo.test', 'a página pública lê o encarregado');
select is((select public.politica_da_entidade('00000000002291') ->> 'encarregado'), null, 'sem encarregado vem vazio');
reset role;
update public.entidades set situacao = 'suspensa' where id = public.tst_id('0b');
select is((select public.politica_da_entidade('00000000002291')), null, 'entidade suspensa não aparece');

select * from finish();
rollback;
