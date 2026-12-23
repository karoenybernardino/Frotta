-- Abastecimento na estrada e exclusão com senha. Tudo fictício, ROLLBACK no fim.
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
from (values ('a2','0a','AAA-0050'), ('a3','0a','AAA-0051'), ('a4','0a','AAA-0052'), ('a7','0a','AAA-0053'), ('a8','0a','AAA-0054'), ('b2','0b','BBB-0050')) t(p, e, c);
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
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome)
values (public.tst_id('f9'), public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício');
insert into public.requisicoes (entidade_id, ano, numero, codigo, veiculo_id, fornecedor_id, veiculo_resumo, combustivel, litros_max, valida_ate, emitida_por)
values (public.tst_id('0a'), 2026, 1, 'REQ-2026-0001', public.tst_id('c1'), public.tst_id('f9'), 'sem placa, Marca Modelo', 'D', 40, now() + interval '1 day', public.tst_id('a2')),
  (public.tst_id('0a'), 2026, 2, 'REQ-2026-0002', public.tst_id('c2'), public.tst_id('f9'), 'sem placa, Marca Outro', 'D', 40, now() + interval '1 day', public.tst_id('a2'));

insert into public.destinacoes (entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
values (public.tst_id('0a'), public.tst_id('c2'), public.tst_id('f1'), extract(year from app.hoje())::integer,
  make_date(extract(year from app.hoje())::integer, 1, 1), 1000, '2', extract(year from app.hoje())::integer * 100 + 1);

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array['public.veiculos_para_estrada()', 'public.minhas_estradas()',
  'public.registrar_estrada(uuid, date, time, integer, text, numeric, numeric, numeric, text, text)',
  'public.lancar_estrada(uuid, uuid, text, text[])', 'public.recusar_estrada(uuid, text)',
  'public.excluir_condutor(uuid, uuid)', 'public.excluir_processo_baixa(uuid, uuid)']) f;
select ok(not has_function_privilege('authenticated', f, 'execute'), 'só o servidor executa ' || f)
from unnest(array['public.excluir_condutor(uuid, uuid)', 'public.excluir_processo_baixa(uuid, uuid)']) f;
select table_privs_are('public', 'abastecimentos_estrada', 'authenticated', array['SELECT'], 'estrada: só leitura direta');

set local role authenticated;
select public.tst_entrar('a7');
select results_eq('select id from public.veiculos_para_estrada()', $$values (public.tst_id('c1'))$$, 'o motorista vê só o veículo que está com ele');
select lives_ok($$select public.registrar_estrada(public.tst_id('c1'), app.hoje(), '10:00', 1100, 'D', 30, 6.00, 180.00, '4', 'Posto da Estrada')$$,
  'motorista registra com dinheiro adiantado');
select throws_ok($$select public.registrar_estrada(public.tst_id('c2'), app.hoje(), '10:00', 1100, 'D', 30, 6.00, 180.00, '4', 'Posto da Estrada')$$,
  'P0001', 'Este veículo não está com você.');
select throws_ok($$select public.registrar_estrada(public.tst_id('c1'), app.hoje(), '11:00', 1100, 'D', 30, 6.00, 180.00, '2', 'Posto da Estrada')$$,
  'P0001', 'Este abastecimento já foi enviado.');

select public.tst_entrar('a8');
select is((select count(*) from public.abastecimentos_estrada), 0::bigint, 'outro motorista não vê');
select public.tst_entrar('b2');
select is((select count(*) from public.abastecimentos_estrada), 0::bigint, 'outra entidade não vê');

select public.tst_entrar('a2');
select throws_ok($$select public.lancar_estrada((select id from public.abastecimentos_estrada), public.tst_id('f9'), '', '{}')$$,
  'P0001', 'Falta o comprovante. Peça a foto ao motorista.');
select lives_ok($$select public.recusar_estrada((select id from public.abastecimentos_estrada), 'Comprovante não foi entregue')$$, 'gestor recusa com motivo');
select throws_ok($$select public.excluir_condutor(public.tst_id('a2'), public.tst_id('c8'))$$, '42501', null, 'o navegador não exclui direto');

reset role;
select throws_ok($$select public.excluir_condutor(public.tst_id('a3'), public.tst_id('c8'))$$, '42501', null, 'só o gestor geral exclui');
select throws_ok($$select public.excluir_condutor(public.tst_id('b2'), public.tst_id('c8'))$$, '42501', null, 'gestor de outra entidade não exclui');
select lives_ok($$select public.excluir_condutor(public.tst_id('a2'), public.tst_id('c8'))$$, 'gestor exclui o condutor');
select ok((select excluido_em is not null and not ativo and usuario_id is null from public.condutores where id = public.tst_id('c8')), 'sai das listas e solta o login');
select throws_ok($$update public.condutores set ativo = true where id = public.tst_id('c8')$$, 'P0001', 'Este registro foi excluído e não muda mais.');

select * from finish();
rollback;
