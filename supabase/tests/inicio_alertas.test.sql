-- Ordem de serviço (Etapa 6a): fechamento do mês, trava e isolamento. Tudo fictício, ROLLBACK no fim.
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

select ok(not has_function_privilege('anon', 'public.tratar_alerta(text, text)', 'execute'), 'anon não executa tratar_alerta');
select table_privs_are('public', 'alertas_tratados', 'authenticated', array['SELECT'], 'alertas tratados: só leitura direta');
select table_privs_are('public', 'alertas_tratados', 'anon', array[]::text[], 'alertas tratados: anon sem privilégio');
select table_privs_are('public', 'consumo_veiculo_mes', 'anon', array[]::text[], 'consumo: anon sem privilégio');
select table_privs_are('public', 'gasto_veiculo_mes', 'anon', array[]::text[], 'gasto: anon sem privilégio');

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','a5','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','a5','b2']) p;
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
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a5'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');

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
select public.tst_id(x), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', make_date(public.tst_ano(), 1, 2), 100, 60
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




set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.tst_abast('c1', 3, 5, 150)$$, 'primeiro abastecimento de c1');
select lives_ok($$select public.tst_abast('c1', 3, 6, 160)$$, 'segundo abastecimento de c1');
select lives_ok($$select public.tst_abast('c5', 3, 5, 120)$$, 'único abastecimento de c5');

select results_eq($$select abastecimentos, litros, km_inicial, km_final, litros_rodados from public.consumo_veiculo_mes where veiculo_id = public.tst_id('c1')$$,
  $$values (2, 80.000::numeric, 150, 160, 40.000::numeric)$$, 'consumo de c1: litros rodados sem o primeiro abastecimento');
select results_eq($$select abastecimentos, litros_rodados from public.consumo_veiculo_mes where veiculo_id = public.tst_id('c5')$$,
  $$values (1, 0.000::numeric)$$, 'com um abastecimento só, litros rodados é zero (a tela mostra sem dado)');
select results_eq($$select abastecimentos, valor from public.gasto_veiculo_mes where veiculo_id = public.tst_id('c1')$$,
  $$values (2, 400.00::numeric)$$, 'gasto de c1');

-- Cancelado sai das contas.
select lives_ok($$select public.cancelar_abastecimento((select id from public.abastecimentos where odometro = 160), 'Lançado por engano no posto')$$, 'cancela o segundo');
select results_eq($$select abastecimentos, litros from public.consumo_veiculo_mes where veiculo_id = public.tst_id('c1')$$,
  $$values (1, 40.000::numeric)$$, 'cancelado não conta no consumo');

-- Isolamento da visão
select public.tst_entrar('a5');
select isnt_empty('select 1 from public.consumo_veiculo_mes', 'controle interno lê o consumo');
select public.tst_entrar('a3');
select isnt_empty('select 1 from public.consumo_veiculo_mes', 'responsável da secretaria lê o consumo da sua secretaria');
select public.tst_entrar('a4');
select is_empty('select 1 from public.consumo_veiculo_mes', 'responsável de outra secretaria não lê o consumo');
select is_empty('select 1 from public.gasto_veiculo_mes', 'nem o gasto');
select public.tst_entrar('b2');
select is_empty('select 1 from public.consumo_veiculo_mes', 'outra entidade não lê o consumo');
select is_empty('select 1 from public.gasto_veiculo_mes', 'nem o gasto');

-- Tratar alerta
select public.tst_entrar('a5');
select throws_ok($$select public.tratar_alerta('abastecimento:1:duplicado', 'Era o mesmo cupom lançado duas vezes')$$, '42501', null, 'controle interno não trata');
select public.tst_entrar('a3');
select throws_ok($$select public.tratar_alerta('abastecimento:1:duplicado', 'Era o mesmo cupom lançado duas vezes')$$, '42501', null, 'responsável da secretaria não trata');
select public.tst_entrar('a2');
select throws_ok($$select public.tratar_alerta('abastecimento:1:duplicado', 'curto')$$, 'P0001', 'Explique em pelo menos 15 letras o que foi feito.', 'justificativa curta recusa');
select throws_ok($$select public.tratar_alerta('ABC', 'Era o mesmo cupom lançado duas vezes')$$, 'P0001', 'Alerta inválido.', 'chave curta recusa');
select throws_ok($$select public.tratar_alerta('com espaço e maiúsculas', 'Era o mesmo cupom lançado duas vezes')$$, 'P0001', 'Alerta inválido.', 'chave com espaço recusa');
select throws_ok($$select public.tratar_alerta('abastecimento:1:duplicado', repeat('a', 301))$$, 'P0001', 'A justificativa pode ter até 300 letras.', 'justificativa longa recusa');
select lives_ok($$select public.tratar_alerta('abastecimento:1:duplicado', '123456789012345')$$, 'justificativa de 15 letras passa');
select throws_ok($$select public.tratar_alerta('abastecimento:1:duplicado', 'Tratando de novo o mesmo alerta')$$, 'P0001', 'Este alerta já foi tratado.', 'segunda vez recusa');
select throws_ok($$insert into public.alertas_tratados (entidade_id, chave, justificativa) values (public.tst_id('0a'), 'abastecimento:2:x', 'Justificativa bem longa')$$, '42501', null, 'não insere direto');
select throws_ok($$update public.alertas_tratados set justificativa = 'Outra justificativa longa'$$, '42501', null, 'não altera direto');
select throws_ok($$delete from public.alertas_tratados$$, '42501', null, 'não apaga');
select isnt_empty('select 1 from public.alertas_tratados', 'gestor lê os tratados');
select public.tst_entrar('a5');
select isnt_empty('select 1 from public.alertas_tratados', 'controle interno lê os tratados');
select public.tst_entrar('a3');
select is_empty('select 1 from public.alertas_tratados', 'responsável da secretaria não lê os tratados');
select public.tst_entrar('b2');
select is_empty('select 1 from public.alertas_tratados', 'outra entidade não lê os tratados');
select lives_ok($$select public.tratar_alerta('abastecimento:1:duplicado', 'Mesma chave em outra entidade serve')$$, 'a mesma chave vale em outra entidade');

reset role;
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'alertas_tratados' and acao = 'alertas_tratados.insert'$$, 'o tratamento fica na trilha');

select * from finish();
rollback;
