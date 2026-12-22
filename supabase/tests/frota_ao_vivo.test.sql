-- Frota ao vivo: posição só na viagem em curso, quem vê, rastro, consumo e descarte (Etapa 8h). Tudo fictício, ROLLBACK no fim.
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

-- a2 gestor; a3 responsável da Saúde; a4 responsável de Obras; a7 motorista com viagem; a8 motorista sem viagem; b2 gestor da entidade B.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','a7','a8','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','a7','a8','b2']) p;
insert into public.municipios values ('995', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '995', 'P', 'Prefeitura Fictícia A', '00000000000910', 'AAA', 'ativa'),
  (public.tst_id('0b'), '995', 'C', 'Câmara Fictícia B', '00000000001002', 'BBB', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values (public.tst_id('0a'), 'combustivel', true, 'contrato');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
select public.tst_id(p), public.tst_id(e), c, 'Pessoa ' || p, false
from (values ('a2','0a','AAA-0070'), ('a3','0a','AAA-0071'), ('a4','0a','AAA-0072'), ('a7','0a','AAA-0073'), ('a8','0a','AAA-0074'), ('b2','0b','BBB-0070')) t(p, e, c);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a7'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0a'), public.tst_id('a8'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome)
values (public.tst_id('e1'), public.tst_id('0a'), extract(year from now() at time zone 'America/Fortaleza')::integer, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id)
values (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e1'), '1001', 'Hospital', public.tst_id('d1'));
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro)
values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', '2024-01-02', 1000),
       (public.tst_id('c2'), public.tst_id('0a'), 'Marca', 'Outro', 2020, 2020, 'D', 'Z', 'P', '2024-01-02', 1000);
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
values (public.tst_id('d5'), public.tst_id('0a'), public.tst_id('c1'), public.tst_id('f1'),
  extract(year from now() at time zone 'America/Fortaleza')::integer,
  make_date(extract(year from now() at time zone 'America/Fortaleza')::integer, 1, 1), 1000, '2',
  extract(year from now() at time zone 'America/Fortaleza')::integer * 100 + 1);
insert into public.condutores (id, entidade_id, unidade_id, usuario_id, nome, matricula, vinculo, cpf, rg, cnh_numero, cnh_categoria,
  primeira_habilitacao, cnh_validade, cursos)
values (public.tst_id('c7'), public.tst_id('0a'), public.tst_id('d1'), public.tst_id('a7'), 'Motorista Fictício', '1001', 'efetivo', '52998224725', '1234567',
  '12345678901', 'D', '2010-01-01', '2035-01-01', '{escolar}'),
  (public.tst_id('c8'), public.tst_id('0a'), public.tst_id('d1'), public.tst_id('a8'), 'Outro Motorista', '1002', 'efetivo', '11144477735', '7654321',
  '10987654321', 'B', '2012-01-01', '2035-01-01', '{}');
-- Viagem em curso do a7 com o c1, saída há 2 horas.
insert into public.viagens (id, entidade_id, veiculo_id, condutor_id, saida_em, odometro_saida)
values (public.tst_id('e5'), public.tst_id('0a'), public.tst_id('c1'), public.tst_id('c7'), now() - interval '2 hours', 1000);
insert into public.agendamentos (entidade_id, veiculo_id, condutor_id, inicio, fim, destino, motivo, passageiros, origem)
values (public.tst_id('0a'), public.tst_id('c1'), public.tst_id('c7'), now() - interval '2 hours', now() + interval '6 hours', 'Fortaleza', 'Levar paciente ao hospital', 3, 'reserva');

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array['public.enviar_posicao(uuid, numeric, numeric, numeric, numeric, numeric, timestamptz)', 'public.frota_ao_vivo()',
  'public.rastro_do_dia(uuid)', 'public.consumo_do_mes()', 'public.descartar_posicoes_antigas()']) f;
select ok(not has_function_privilege('authenticated', 'public.descartar_posicoes_antigas()', 'execute'), 'só o serviço descarta posições');
select table_privs_are('public', 'posicoes', 'authenticated', array['SELECT'], 'posicoes: só leitura direta');
select table_privs_are('public', 'posicoes', 'anon', array[]::text[], 'posicoes: anon sem privilégio');

set local role authenticated;

select public.tst_entrar('a8');
select throws_ok($$select public.enviar_posicao(public.tst_id('aa'), -3.73, -38.52, 5, 0, 0, now())$$, 'P0001', 'Não há viagem sua em curso.', 'sem viagem, recusa');
select public.tst_entrar('a3');
select throws_ok($$select public.enviar_posicao(public.tst_id('aa'), -3.73, -38.52, 5, 0, 0, now())$$, '42501', null, 'quem não é motorista não envia');

select public.tst_entrar('a7');
select throws_ok($$select public.enviar_posicao(public.tst_id('aa'), 95, -38.52, 5, 0, 0, now())$$, 'P0001', 'A posição do aparelho não é válida.', 'latitude fora da faixa');
select throws_ok($$select public.enviar_posicao(public.tst_id('aa'), -3.73, -38.52, 5, 0, 0, now() - interval '2 hours')$$, 'P0001', null, 'posição velha demais');
-- Saída há 2 horas: para provar a trava da saída, puxa a viagem para 10 minutos atrás.
reset role;
update public.viagens set saida_em = now() - interval '10 minutes' where id = public.tst_id('e5');
set local role authenticated;
select public.tst_entrar('a7');
select throws_ok($$select public.enviar_posicao(public.tst_id('ac'), -3.73, -38.52, 5, 0, 0, now() - interval '11 minutes')$$, 'P0001', 'A posição é anterior à saída desta viagem.', 'posição anterior à saída é recusada');
select lives_ok($$select public.enviar_posicao(public.tst_id('a1'), -3.7300, -38.52, 5, 20, 90, now() - interval '1 minute')$$, 'envia a primeira posição');
select lives_ok($$select public.enviar_posicao(public.tst_id('a2'), -3.7291, -38.52, 5, 30, 90, now())$$, 'envia a segunda');
select lives_ok($$select public.enviar_posicao(public.tst_id('a2'), -3.7291, -38.52, 5, 30, 90, now())$$, 'reenviar a mesma chave não dá erro');
select is((select count(*)::integer from public.posicoes), 0, 'o motorista não lê a tabela direto');
select is((select count(*)::integer from public.frota_ao_vivo()), 0, 'nem a frota ao vivo');
select throws_ok($$update public.posicoes set latitude = 0$$, '42501', null, 'ninguém altera posição');

select public.tst_entrar('a2');
select is((select count(*)::integer from public.posicoes), 2, 'o gestor vê as 2 posições (a repetida não duplicou)');
select is((select situacao from public.frota_ao_vivo()), 'andando', 'em viagem e andando');
select ok((select km_hoje from public.frota_ao_vivo()) between 0.1 and 0.2, 'uns 100 m pelo GPS');
select is((select count(*)::integer from public.rastro_do_dia(public.tst_id('c1'))), 2, 'rastro do dia com 2 pontos');
select ok((select km_gps from public.consumo_do_mes() where veiculo_id = public.tst_id('c1')) between 0.1 and 0.2, 'consumo do mês traz o km pelo GPS');
select is((select litros from public.consumo_do_mes() where veiculo_id = public.tst_id('c1')), null, 'e sem litros ainda');

select public.tst_entrar('a3');
select is((select count(*)::integer from public.frota_ao_vivo()), 1, 'o responsável da unidade vê o veículo da unidade');
select public.tst_entrar('a4');
select is((select count(*)::integer from public.frota_ao_vivo()), 0, 'o responsável de outra unidade não vê');
select is((select count(*)::integer from public.rastro_do_dia(public.tst_id('c1'))), 0, 'nem o rastro');
select is((select count(*)::integer from public.posicoes), 0, 'nem a tabela');
select public.tst_entrar('b2');
select is((select count(*)::integer from public.frota_ao_vivo()), 0, 'outra entidade não vê nada');
select is((select count(*)::integer from public.posicoes), 0, 'nem a tabela');

-- Celular sem velocidade nem precisão: fica vazio (não 400 km/h) e o veículo aparece parado.
set local role authenticated;
select public.tst_entrar('a7');
select lives_ok($$select public.enviar_posicao(public.tst_id('a4'), -3.7291, -38.52, null, null, null, now() + interval '1 second')$$, 'aceita sem velocidade');
select public.tst_entrar('a2');
select is((select velocidade_kmh from public.posicoes where chave = public.tst_id('a4')), null, 'velocidade vazia');
select is((select precisao_m from public.posicoes where chave = public.tst_id('a4')), null, 'precisão vazia');
select is((select situacao from public.frota_ao_vivo()), 'parado', 'sem velocidade: parado');
reset role;

-- Descarte depois de 90 dias.
reset role;
insert into public.posicoes (entidade_id, viagem_id, veiculo_id, condutor_id, latitude, longitude, registrada_em, chave)
values (public.tst_id('0a'), public.tst_id('e5'), public.tst_id('c1'), public.tst_id('c7'), -3.7, -38.5, now() - interval '91 days', public.tst_id('a3')),
  (public.tst_id('0a'), public.tst_id('e5'), public.tst_id('c1'), public.tst_id('c7'), -3.7, -38.5, now() - interval '89 days', public.tst_id('a5'));
select is(public.descartar_posicoes_antigas(), 1, 'descarta só a de mais de 90 dias');
select is((select count(*)::integer from public.posicoes), 4, 'as recentes ficam, inclusive a de 89 dias');
select results_eq($$select apagadas, ok from public.limpezas_posicoes where executada_em = now()$$, $$values (1, true)$$, 'a execução fica registrada');

select table_privs_are('public', 'limpezas_posicoes', 'authenticated', array['SELECT'], 'limpezas: só leitura');
select table_privs_are('public', 'limpezas_posicoes', 'anon', array[]::text[], 'limpezas: anon sem privilégio');
set local role authenticated;
select public.tst_entrar('a2');
select is((select count(*)::integer from public.limpezas_posicoes), 0, 'gestor de entidade não vê as execuções');
reset role;
insert into auth.users (id, email) values (public.tst_id('e9'), 'e9@exemplo.test');
insert into auth.sessions (id, user_id) values (public.tst_id('e9'), public.tst_id('e9'));
insert into public.equipe (usuario_id, codigo_acesso, nome, papel, troca_senha_obrigatoria) values (public.tst_id('e9'), 'FRT-0099', 'Equipe Fictícia', 'suporte', false);
set local role authenticated;
select public.tst_entrar('e9');
select ok((select count(*) from public.limpezas_posicoes) >= 1, 'a equipe FROTTA vê');
reset role;

select * from finish();
rollback;
