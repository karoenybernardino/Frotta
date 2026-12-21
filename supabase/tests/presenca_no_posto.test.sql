-- Presença no posto (GPS pontual, Etapa 8h): distância e resultado, sem guardar a posição do motorista. Tudo fictício, ROLLBACK no fim.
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

select ok(not has_function_privilege('anon', 'public.registrar_presenca_posto(uuid, numeric, numeric, numeric)', 'execute'), 'anon não executa');
select table_privs_are('public', 'presencas_posto', 'authenticated', array['SELECT'], 'presencas_posto: só leitura direta');
select table_privs_are('public', 'presencas_posto', 'anon', array[]::text[], 'presencas_posto: anon sem privilégio');
select is_empty($$select 1 from information_schema.columns where table_name = 'presencas_posto' and column_name in ('latitude', 'longitude')$$,
  'a posição do motorista não é gravada');

-- a2 gestor; a7 e a8 motoristas; b2 gestor da entidade B.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a7','a8','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a7','a8','b2']) p;
insert into public.municipios values ('995', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '995', 'P', 'Prefeitura Fictícia A', '00000000000910', 'AAA', 'ativa'),
  (public.tst_id('0b'), '995', 'C', 'Câmara Fictícia B', '00000000001002', 'BBB', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values (public.tst_id('0a'), 'combustivel', true, 'contrato');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Saúde');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
select public.tst_id(p), public.tst_id(e), c, 'Pessoa ' || p, false
from (values ('a2','0a','AAA-0060'), ('a7','0a','AAA-0061'), ('a8','0a','AAA-0062'), ('b2','0b','BBB-0060')) t(p, e, c);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a7'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0a'), public.tst_id('a8'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.condutores (id, entidade_id, unidade_id, usuario_id, nome, matricula, vinculo, cpf, rg, cnh_numero, cnh_categoria,
  primeira_habilitacao, cnh_validade, cursos)
values (public.tst_id('c7'), public.tst_id('0a'), public.tst_id('d1'), public.tst_id('a7'), 'Motorista Fictício', '1001', 'efetivo', '52998224725', '1234567',
  '12345678901', 'D', '2010-01-01', '2035-01-01', '{escolar}'),
  (public.tst_id('c8'), public.tst_id('0a'), public.tst_id('d1'), public.tst_id('a8'), 'Outro Motorista', '1002', 'efetivo', '11144477735', '7654321',
  '10987654321', 'B', '2012-01-01', '2035-01-01', '{}');
-- Posto com localização, posto sem localização e uma oficina.
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome, latitude, longitude) values
  (public.tst_id('b1'), public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício Um', -3.730000, -38.520000),
  (public.tst_id('b2'), public.tst_id('0a'), 'posto', '1', '00000000000272', 'Posto Fictício Dois', null, null),
  (public.tst_id('b3'), public.tst_id('0a'), 'oficina', '1', '00000000000353', 'Oficina Fictícia', null, null);

set local role authenticated;

select public.tst_entrar('a7');
-- 0,0009 grau de latitude são uns 100 m; 0,018 são uns 2 km.
select is((select situacao from public.registrar_presenca_posto(public.tst_id('b1'), -3.729100, -38.520000, 5)), 'dentro', 'a 100 m: dentro');
select ok((select distancia_m from public.presencas_posto where situacao = 'dentro' and precisao_m = 5) between 95 and 105, 'a distância guardada é de uns 100 m');
select is((select situacao from public.registrar_presenca_posto(public.tst_id('b1'), -3.712000, -38.520000, 5)), 'fora', 'a 2 km: fora do raio de 500 m');
select is((select situacao from public.registrar_presenca_posto(public.tst_id('b1'), -3.712000, -38.520000, 5000)), 'dentro',
  'a precisão do GPS é descontada: 2 km com precisão de 5 km não prova nada');
select is((select situacao from public.registrar_presenca_posto(public.tst_id('b1'), null, null, null)), 'sem_posicao', 'sem posição: registra sem posição');
select is((select distancia_m from public.presencas_posto where situacao = 'sem_posicao'), null, 'e sem distância');
select throws_ok($$select public.registrar_presenca_posto(public.tst_id('b1'), -3.7, null, 5)$$, 'P0001', 'A posição do aparelho veio incompleta. Tente de novo.', 'só a latitude: recusa');
select throws_ok($$select public.registrar_presenca_posto(public.tst_id('b1'), 95, -38.5, 5)$$, 'P0001', null, 'latitude fora da faixa');
select throws_ok($$select public.registrar_presenca_posto(public.tst_id('b2'), -3.7, -38.5, 5)$$, 'P0001', 'Este posto ainda não tem localização cadastrada. Avise o gestor.', 'posto sem localização');
select throws_ok($$select public.registrar_presenca_posto(public.tst_id('b3'), -3.7, -38.5, 5)$$, 'P0001', 'Escolha um posto da lista.', 'oficina não é posto');
select throws_ok($$update public.presencas_posto set situacao = 'dentro'$$, '42501', null, 'o motorista não altera a presença');

select is((select count(*)::integer from public.postos_da_entidade()), 2, 'o motorista vê os 2 postos da entidade, sem a oficina');
select is((select count(*)::integer from public.minhas_presencas()), 4, 'e as 4 presenças dele');

select public.tst_entrar('a2');
select is((select count(*)::integer from public.postos_da_entidade()), 0, 'quem não é motorista não recebe a lista');
select throws_ok($$select public.registrar_presenca_posto(public.tst_id('b1'), -3.73, -38.52, 5)$$, '42501', null, 'quem não é motorista não registra');
select is((select count(*)::integer from public.presencas_posto), 4, 'o gestor vê todas da entidade');

select public.tst_entrar('a8');
select is((select count(*)::integer from public.minhas_presencas()), 0, 'o colega não vê as do outro motorista na lista dele');
select is((select count(*)::integer from public.presencas_posto), 0, 'o colega não vê as do outro motorista');

select public.tst_entrar('a2');
select lives_ok($$update public.fornecedores set latitude = -3.74, longitude = -38.53 where id = public.tst_id('b2')$$, 'o gestor grava a localização do posto');
select is((select latitude from public.fornecedores where id = public.tst_id('b2')), -3.740000::numeric, 'e ela fica gravada');

select public.tst_entrar('b2');
select is((select count(*)::integer from public.presencas_posto), 0, 'a outra entidade não vê nada');

select * from finish();
rollback;
