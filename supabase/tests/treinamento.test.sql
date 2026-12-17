-- Treinamento: lições e certificado (Etapa 8e). Tudo fictício, ROLLBACK no fim.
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

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array['public.concluir_licao(text, text)', 'public.emitir_certificado(text, text[])']) f;
select table_privs_are('public', 'licoes_concluidas', 'authenticated', array['SELECT'], 'licoes: só leitura direta');
select table_privs_are('public', 'certificados_treinamento', 'authenticated', array['SELECT'], 'certificados: só leitura direta');
select table_privs_are('public', 'certificados_treinamento', 'anon', array[]::text[], 'certificados: anon sem privilégio');

-- a2 gestor; a3 motorista; a4 outro motorista; a5 controle interno; b2 gestor da entidade B.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','a5','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','a5','b2']) p;
insert into public.municipios values ('995', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '995', 'P', 'Prefeitura Fictícia A', '00000000000910', 'AAA', 'ativa'),
  (public.tst_id('0b'), '995', 'C', 'Câmara Fictícia B', '00000000001002', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Saúde');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
select public.tst_id(p), public.tst_id(e), c, 'Pessoa ' || p, false
from (values ('a2','0a','AAA-0060'), ('a3','0a','AAA-0061'), ('a4','0a','AAA-0062'), ('a5','0a','AAA-0063'), ('b2','0b','BBB-0060')) t(p, e, c);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0a'), public.tst_id('a5'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');

set local role authenticated;

select public.tst_entrar('a3');
select throws_ok($$select public.concluir_licao('x', 'abastecer-1')$$, 'P0001', 'Lição não encontrada.', 'trilha desconhecida');
select throws_ok($$select public.concluir_licao('motorista', 'Maiúscula')$$, 'P0001', 'Lição não encontrada.', 'nome de lição fora do padrão');
select lives_ok($$select public.concluir_licao('motorista', 'abastecer-1')$$, 'conclui uma lição');
select lives_ok($$select public.concluir_licao('motorista', 'abastecer-1')$$, 'repetir não dá erro');
select is((select count(*)::integer from public.licoes_concluidas), 1, 'e não duplica');
select throws_ok($$select public.emitir_certificado('motorista', array['abastecer-1', 'viagem-1'])$$, 'P0001', 'Faltam lições para terminar a trilha.', 'faltando lição, sem certificado');
select throws_ok($$select public.emitir_certificado('motorista', array[]::text[])$$, 'P0001', null, 'lista vazia não vale');
select lives_ok($$select public.concluir_licao('motorista', 'viagem-1')$$, 'conclui a segunda');
select is(public.emitir_certificado('motorista', array['abastecer-1', 'viagem-1']),
  'TRE-' || extract(year from app.hoje())::integer || '-0001', 'emite o primeiro código do ano');
select is(public.emitir_certificado('motorista', array['abastecer-1', 'viagem-1']),
  'TRE-' || extract(year from app.hoje())::integer || '-0001', 'pedir de novo devolve o mesmo');
select is((select count(*)::integer from public.certificados_treinamento), 1, 'um certificado só');
select throws_ok($$delete from public.licoes_concluidas$$, '42501', null, 'lição não se apaga (sem privilégio)');

select public.tst_entrar('a4');
select is((select count(*)::integer from public.licoes_concluidas), 0, 'o colega não vê as lições do outro');
select is((select count(*)::integer from public.certificados_treinamento), 0, 'nem o certificado');
select throws_ok($$select public.emitir_certificado('motorista', array['abastecer-1', 'viagem-1'])$$, 'P0001', 'Faltam lições para terminar a trilha.', 'lição de outro não vale para mim');
select lives_ok($$select public.concluir_licao('motorista', 'abastecer-1')$$, 'o colega conclui a sua');
select is(public.emitir_certificado('motorista', array['abastecer-1']), 'TRE-' || extract(year from app.hoje())::integer || '-0002', 'o código seguinte do ano');

select public.tst_entrar('a2');
select is((select count(*)::integer from public.certificados_treinamento), 2, 'o gestor vê os da entidade');
select public.tst_entrar('a5');
select is((select count(*)::integer from public.licoes_concluidas), 3, 'o controle interno vê as lições da entidade');
select public.tst_entrar('b2');
select is((select count(*)::integer from public.certificados_treinamento), 0, 'outra entidade não vê');
select lives_ok($$select public.concluir_licao('gestor', 'abastecer-1')$$, 'outra entidade conclui as suas');
select is(public.emitir_certificado('gestor', array['abastecer-1']), 'TRE-' || extract(year from app.hoje())::integer || '-0001', 'a numeração é por entidade');

select * from finish();
rollback;
