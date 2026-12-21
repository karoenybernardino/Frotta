-- Painéis e prefeito (Etapa 9a): portal, destino, retrato do SIM, custos e isolamento. Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', 'aal2')::text, true);
$$;
-- Ano passado: as datas de teste valem em qualquer dia do ano.
create function public.tst_ano() returns integer language sql stable as
  $$ select extract(year from now() at time zone 'America/Fortaleza')::integer - 1 $$;
grant execute on function public.tst_id(text), public.tst_entrar(text), public.tst_ano() to authenticated;

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','a5','a6','b2','b6']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','a5','a6','b2','b6']) p;
insert into public.municipios values ('992', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '992', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '992', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values
  (public.tst_id('0a'), 'manutencao', true, 'contrato'), (public.tst_id('0a'), 'combustivel', true, 'contrato');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('a4'), public.tst_id('0a'), 'AAA-0004', 'Pessoa a4', false),
  (public.tst_id('a5'), public.tst_id('0a'), 'AAA-0005', 'Pessoa a5', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false),
  (public.tst_id('a6'), public.tst_id('0a'), 'AAA-0006', 'Pessoa a6', false),
  (public.tst_id('b6'), public.tst_id('0b'), 'BBB-0006', 'Pessoa b6', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a5'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a6'), null, 'prefeito'),
  (public.tst_id('0b'), public.tst_id('b6'), null, 'prefeito');

insert into public.orgaos (id, entidade_id, exercicio, codigo, nome) values
  (public.tst_id('e0'), public.tst_id('0a'), public.tst_ano(), '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id) values
  (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e0'), '1001', 'Hospital', public.tst_id('d1'));
-- b1 oficina, b2 outra oficina, b3 posto, b4 oficina de outra entidade.
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome) values
  (public.tst_id('b1'), public.tst_id('0a'), 'oficina', '1', '00000000000191', 'Oficina Fictícia Um'),
  (public.tst_id('b2'), public.tst_id('0a'), 'oficina', '1', '00000000000272', 'Oficina Fictícia Dois'),
  (public.tst_id('b3'), public.tst_id('0a'), 'posto', '1', '00000000000353', 'Posto Fictício'),
  (public.tst_id('b4'), public.tst_id('0b'), 'oficina', '1', '00000000000434', 'Oficina Fictícia Alheia');

-- c1 e c2 destinados em 10/01 (Saúde); c3 sem destinação; c4 baixado em 30/06; c5 para a leitura do hodômetro; c6 para a trava do abastecimento.
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, capacidade_tanque)
select public.tst_id(x), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', case when x in ('c1', 'c2') then 'L' else 'P' end, make_date(public.tst_ano(), 1, 2), 100, 60
from unnest(array['c1', 'c2', 'c3', 'c4', 'c5', 'c6']) x;
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
select public.tst_id('d' || right(v, 1)), public.tst_id('0a'), public.tst_id(v), public.tst_id('f1'), public.tst_ano(),
  make_date(public.tst_ano(), 1, 10), 100, '2', public.tst_ano() * 100 + 1
from unnest(array['c1', 'c2', 'c4', 'c5', 'c6']) v;
insert into public.baixas (entidade_id, veiculo_id, destinacao_id, data, motivo, odometro)
values (public.tst_id('0a'), public.tst_id('c4'), public.tst_id('d4'), make_date(public.tst_ano(), 6, 30), '5', 100);

-- Abre uma OS: veículo, mês e dia da OS, hodômetro, número, empenho no mesmo dia (ou `p_emp_dias` antes).
create function public.tst_os(
  p_veiculo text, p_mes integer, p_dia integer, p_km integer, p_numero text default '0001',
  p_forn text default 'b1', p_valor numeric default 100.00, p_cpf text default '52998224725',
  p_emp_dias integer default 0, p_desc text default 'Revisão de freios', p_empenho text default '11090012'
) returns uuid language sql as $$
  select public.abrir_ordem_servico(p_numero, make_date(public.tst_ano(), p_mes, p_dia), public.tst_id(p_forn), p_empenho,
    make_date(public.tst_ano(), p_mes, p_dia) - p_emp_dias, p_cpf, 'Responsável Fictício', public.tst_id(p_veiculo), p_km,
    p_valor, p_desc)
$$;
create function public.tst_abast(p_veiculo text, p_mes integer, p_dia integer, p_km integer) returns uuid language sql as $$
  select public.lancar_abastecimento(public.tst_id(p_veiculo), make_date(public.tst_ano(), p_mes, p_dia), null, p_km,
    'D', '1', 40, 5.00, 200.00, '1', public.tst_id('b3'), '52998224725', 'Servidor Fictício', '', '{}')
$$;
create function public.tst_os_id(p_numero text) returns uuid language sql stable as $$
  select id from public.ordens_servico where numero = p_numero and situacao <> 'cancelada'
$$;
grant execute on function public.tst_os(text, integer, integer, integer, text, text, numeric, text, integer, text, text),
  public.tst_abast(text, integer, integer, integer), public.tst_os_id(text) to authenticated;




-- Locação mensal de R$ 3.000 em c2 e por km (R$ 2,00) em c1, o ano todo.
insert into public.locacoes (entidade_id, veiculo_id, cpf_gestor, numero, data_contrato, tipo_doc_locador, doc_locador, nome_locador, forma_cobranca, custo_unitario)
values (public.tst_id('0a'), public.tst_id('c2'), '52998224725', '001', make_date(public.tst_ano(), 1, 1), '1', '00000000000191', 'Locadora Fictícia', '2', 3000),
  (public.tst_id('0a'), public.tst_id('c1'), '52998224725', '002', make_date(public.tst_ano(), 1, 1), '1', '00000000000191', 'Locadora Fictícia', '1', 2);
update public.veiculos set valor_mercado = 50000 where id = public.tst_id('c1');

select ok(not has_function_privilege('anon', 'public.' || f, 'execute'), 'anon não executa ' || f)
from unnest(array['definir_portal(boolean, text)', 'registrar_destino(uuid, text, text)',
  'registrar_conferencia(integer, integer, integer, jsonb, integer)', 'painel_sim(integer)', 'custos_veiculos(date, date)']) f;
select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta')
from unnest(array['portal_decisoes', 'decisoes_destino', 'resumos_sim']) t;

set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.tst_abast('c1', 3, 5, 150)$$, 'primeiro abastecimento de c1');
select lives_ok($$select public.tst_abast('c1', 3, 25, 250)$$, 'segundo abastecimento de c1');

-- Custos de março: 2 x R$ 200 de combustível, 100 km, locação por km R$ 200.
select results_eq($$select combustivel, manutencao, locacao, km, ultimo_uso, valor_mercado from public.custos_veiculos(make_date(public.tst_ano(), 3, 1), make_date(public.tst_ano(), 3, 31)) where veiculo_id = public.tst_id('c1')$$,
  $$values (400.00::numeric, 0::numeric, 200.00::numeric, 100, make_date(public.tst_ano(), 3, 25), 50000.00::numeric)$$, 'custo de c1 em março');
select results_eq($$select locacao from public.custos_veiculos(make_date(public.tst_ano(), 3, 1), make_date(public.tst_ano(), 4, 30)) where veiculo_id = public.tst_id('c2')$$,
  $$values (6000.00::numeric)$$, 'locação mensal em dois meses inteiros');
select throws_ok($$select * from public.custos_veiculos(make_date(public.tst_ano(), 3, 31), make_date(public.tst_ano(), 3, 1))$$, 'P0001', 'Período inválido.', 'período invertido recusa');

-- Prefeito: lê o agregado, não lê as tabelas da frota.
select public.tst_entrar('a6');
select isnt_empty($$select 1 from public.custos_veiculos(make_date(public.tst_ano(), 3, 1), make_date(public.tst_ano(), 3, 31))$$, 'prefeito lê os custos');
select is_empty('select 1 from public.abastecimentos', 'prefeito não lê abastecimento');
select is_empty('select 1 from public.veiculos', 'prefeito não lê veículo');
select is_empty('select 1 from public.condutores', 'prefeito não lê condutor');
select public.tst_entrar('b6');
select is_empty($$select 1 from public.custos_veiculos(make_date(public.tst_ano(), 3, 1), make_date(public.tst_ano(), 3, 31))$$, 'prefeito de outra entidade não vê veículo');
select public.tst_entrar('a3');
select throws_ok($$select * from public.custos_veiculos(make_date(public.tst_ano(), 3, 1), make_date(public.tst_ano(), 3, 31))$$, '42501', null, 'responsável não lê os custos');

-- Portal: só o prefeito liga e desliga.
select public.tst_entrar('a2');
select throws_ok($$select public.definir_portal(true, 'Quero ligar')$$, '42501', null, 'gestor não liga o portal');
select public.tst_entrar('a6');
select throws_ok($$select public.definir_portal(false, 'Já desligado')$$, 'P0001', 'O portal já está assim.', 'começa desligado');
select throws_ok($$select public.definir_portal(true, 'ab')$$, 'P0001', 'Escreva o motivo (de 3 a 120 letras).', 'motivo curto');
select lives_ok($$select public.definir_portal(true, 'Cumprir a LAI')$$, 'liga o portal');
select throws_ok($$select public.definir_portal(true, 'De novo')$$, 'P0001', 'O portal já está assim.', 'não liga duas vezes');
select lives_ok($$select public.definir_portal(false, 'Revisar os dados')$$, 'desliga o portal');
select results_eq('select ligado from public.portal_decisoes order by decidido_em', 'values (true), (false)', 'histórico em ordem');
select throws_ok($$delete from public.portal_decisoes$$, '42501', null, 'não apaga o histórico');
select public.tst_entrar('b6');
select is_empty('select 1 from public.portal_decisoes', 'outra entidade não lê o portal');

-- Destino do ocioso: só o gestor geral, só veículo da própria entidade.
select public.tst_entrar('a5');
select throws_ok($$select public.registrar_destino(public.tst_id('c1'), 'leiloar', 'Veículo sem uso há meses')$$, '42501', null, 'controle interno não decide');
select public.tst_entrar('b2');
select throws_ok($$select public.registrar_destino(public.tst_id('c1'), 'leiloar', 'Veículo sem uso há meses')$$, '42501', null, 'outra entidade não decide');
select public.tst_entrar('a2');
select throws_ok($$select public.registrar_destino(public.tst_id('c1'), 'sumir', 'Veículo sem uso há meses')$$, 'P0001', 'Escolha o destino.', 'destino inválido');
select throws_ok($$select public.registrar_destino(public.tst_id('c1'), 'leiloar', 'curto')$$, 'P0001', 'Escreva de 15 a 300 letras.', 'justificativa curta');
select lives_ok($$select public.registrar_destino(public.tst_id('c1'), 'leiloar', 'Veículo sem uso há meses')$$, 'gestor decide');
select public.tst_entrar('a6');
select isnt_empty('select 1 from public.decisoes_destino', 'prefeito lê as decisões');
select public.tst_entrar('b6');
select is_empty('select 1 from public.decisoes_destino', 'outra entidade não lê as decisões');

-- Retrato do SIM: gravado por quem confere, lido pelo prefeito sem nome de ninguém.
select public.tst_entrar('a6');
select throws_ok($$select public.registrar_conferencia(202603, 5, 6, '[]', 0)$$, '42501', null, 'prefeito não grava retrato');
select public.tst_entrar('a2');
select lives_ok($$select public.registrar_conferencia(202603, 5, 6, '[{"placa":"ABC1D23","titulo":"Vence hoje","secretaria":"Saúde","motorista":"Fulano"}]', 1)$$, 'gestor grava o retrato');
select lives_ok($$select public.registrar_conferencia(202603, 7, 0, '[{"placa":"ABC1D23","titulo":"Vence hoje","secretaria":"Saúde","motorista":"Fulano"}]', 1)$$, 'grava de novo por cima');
select public.tst_entrar('a6');
select results_eq($$select situacao, tabelas_prontas, correcoes, total_graves, alertas -> 0 ? 'motorista' from public.painel_sim(202603)$$,
  $$values (null::text, 7, 0, 1, false)$$, 'prefeito lê o retrato, só placa, título e secretaria');
select is_empty('select 1 from public.resumos_sim', 'prefeito não lê a tabela direto');
select public.tst_entrar('b6');
select results_eq($$select tabelas_prontas from public.painel_sim(202603)$$, $$values (null::integer)$$, 'outra entidade não vê o retrato');

reset role;
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'portal_decisoes'$$, 'portal fica na trilha');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'decisoes_destino'$$, 'destino fica na trilha');

select * from finish();
rollback;
