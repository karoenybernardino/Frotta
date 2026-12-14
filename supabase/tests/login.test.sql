-- Trava de tentativas e registro de sessão (Etapa 2b). Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

select table_privs_are('public', 'tentativas_login', 'anon', array[]::text[], 'anon sem privilégio');
select table_privs_are('public', 'tentativas_login', 'authenticated', array[]::text[], 'authenticated sem privilégio');
select ok(not has_function_privilege(papel, f, 'execute'), papel || ' não executa ' || f)
from unnest(array['anon', 'authenticated']) papel,
     unnest(array['public.iniciar_tentativa_login(text, inet)', 'public.concluir_tentativa_login(bigint)',
                  'public.registrar_falha_login(uuid, inet, text)']) f;
select ok(not has_function_privilege('anon', 'public.registrar_sessao(text, inet, text)', 'execute'), 'anon não registra sessão');

-- Cinco falhas por código; a sexta é barrada. Outro código não é afetado.
select isnt(public.iniciar_tentativa_login(repeat('a', 64), '10.0.0.1'), null, 'tentativa ' || n || ' passa')
from generate_series(1, 5) n;
select is(public.iniciar_tentativa_login(repeat('a', 64), '10.0.0.2'), null, 'a sexta no mesmo código é barrada');
select isnt(public.iniciar_tentativa_login(repeat('b', 64), '10.0.0.2'), null, 'outro código passa');

-- Sucesso não conta.
select public.concluir_tentativa_login(public.iniciar_tentativa_login(repeat('c', 64), '10.0.0.3'))
from generate_series(1, 6);
select isnt(public.iniciar_tentativa_login(repeat('c', 64), '10.0.0.3'), null, 'entrada certa não trava');

-- Vinte falhas do mesmo IP, em códigos diferentes.
select public.iniciar_tentativa_login(lpad(n::text, 64, '0'), '10.0.0.9') from generate_series(1, 20) n;
select is(public.iniciar_tentativa_login(repeat('d', 64), '10.0.0.9'), null, 'o IP trava com 20 falhas');

-- Registro de sessão: só com sessão viva e só a lista fechada.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'f1@exemplo.test');
insert into auth.sessions (id, user_id) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f1');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000000f1","aal":"aal1"}', true);
select lives_ok($$select public.registrar_sessao('sessao.entrada', '10.0.0.1')$$, 'registra a entrada');
select lives_ok($$select public.registrar_sessao('login.falha', '10.0.0.1')$$, 'ação fora da lista não dá erro');
reset role;
select results_eq($$select acao from public.auditoria where usuario_id = '00000000-0000-0000-0000-0000000000f1'$$,
  array['sessao.entrada'], 'só o evento da lista entra');

select * from finish();
rollback;
