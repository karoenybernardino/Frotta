-- Ordem de serviço (Etapa 5a): cada trava no limite exato e o isolamento. Tudo fictício, ROLLBACK no fim.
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

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array[
  'public.abrir_ordem_servico(text, date, uuid, text, date, text, text, uuid, integer, numeric, text)',
  'public.adicionar_veiculo_os(uuid, uuid, integer, numeric, text)',
  'public.retirar_veiculo_da_os(uuid, text)',
  'public.concluir_ordem_servico(uuid, date)',
  'public.cancelar_ordem_servico(uuid, text)']) f;
select table_privs_are('public', 'ordens_servico', 'authenticated', array['SELECT'], 'OS: só leitura direta');
select table_privs_are('public', 'os_veiculos', 'authenticated', array['SELECT'], 'linhas da OS: só leitura direta');
select table_privs_are('public', 'ordens_servico', 'anon', array[]::text[], 'OS: anon sem privilégio');
select table_privs_are('public', 'os_veiculos', 'anon', array[]::text[], 'linhas da OS: anon sem privilégio');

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

-- ---------------------------------------------------------------------------
-- Quem pode abrir
-- ---------------------------------------------------------------------------
set local role authenticated;
select public.tst_entrar('b2');
select throws_ok($$select public.tst_os('c1', 3, 1, 100)$$, '42501', null, 'outra entidade não abre (módulo desligado nela)');
select public.tst_entrar('a3');
select throws_ok($$select public.tst_os('c1', 3, 1, 100)$$, '42501', null, 'responsável da secretaria só lê');
select public.tst_entrar('a5');
select throws_ok($$select public.tst_os('c1', 3, 1, 100)$$, '42501', null, 'controle interno só lê');

reset role;
update public.entidade_modulos set ativo = false where entidade_id = public.tst_id('0a') and modulo = 'manutencao';
set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.tst_os('c1', 3, 1, 100)$$, '42501', 'sem permissão', 'módulo de manutenção desligado recusa no banco');
reset role;
update public.entidade_modulos set ativo = true where entidade_id = public.tst_id('0a') and modulo = 'manutencao';
set local role authenticated;
select public.tst_entrar('a2');

-- ---------------------------------------------------------------------------
-- Empenho prévio: no mesmo dia passa, um dia depois bloqueia
-- ---------------------------------------------------------------------------
select lives_ok($$select public.tst_os('c1', 3, 1, 100, '0001')$$, 'empenho no mesmo dia da ordem passa');
select lives_ok($$select public.tst_os('c1', 3, 2, 100, '0002', 'b1', 100, '52998224725', 1)$$, 'empenho um dia antes passa');
select throws_ok($$select public.abrir_ordem_servico('0003', make_date(public.tst_ano(), 3, 3), public.tst_id('b1'), '11090012',
  make_date(public.tst_ano(), 3, 4), '52998224725', 'Responsável Fictício', public.tst_id('c1'), 100, 100, 'Revisão')$$,
  'P0001', 'O empenho precisa ser anterior à ordem. A nota de empenho tem data depois da ordem de serviço.', 'empenho um dia depois bloqueia');
select throws_ok($$select public.abrir_ordem_servico('0003', make_date(public.tst_ano(), 3, 3), public.tst_id('b1'), '11090012',
  null, '52998224725', 'Responsável Fictício', public.tst_id('c1'), 100, 100, 'Revisão')$$, 'P0001', null, 'sem data de empenho bloqueia');

-- ---------------------------------------------------------------------------
-- Destinação e data
-- ---------------------------------------------------------------------------
select throws_ok($$select public.tst_os('c3', 3, 5, 100, '0010')$$, 'P0001', null, 'sem destinação bloqueia');
select throws_ok($$select public.tst_os('c1', 1, 9, 100, '0011')$$, 'P0001', null, 'um dia antes da inclusão bloqueia');
select lives_ok($$select public.tst_os('c2', 1, 10, 100, '0012')$$, 'no dia da inclusão passa');
select lives_ok($$select public.tst_os('c4', 6, 30, 100, '0013')$$, 'no dia da baixa passa');
select throws_ok($$select public.tst_os('c4', 7, 1, 100, '0014')$$, 'P0001', null, 'um dia depois da baixa bloqueia');
select throws_ok($$select public.abrir_ordem_servico('0015', current_date + 1, public.tst_id('b1'), '11090012', current_date,
  '52998224725', 'Responsável Fictício', public.tst_id('c1'), 100, 100, 'Revisão')$$, 'P0001', null, 'amanhã bloqueia');

-- ---------------------------------------------------------------------------
-- Número, empenho, oficina, valor, serviço e responsável
-- ---------------------------------------------------------------------------
select lives_ok($$select public.tst_os('c1', 3, 6, 100, '1234567890')$$, 'número com 10 caracteres passa');
select throws_ok($$select public.tst_os('c1', 3, 7, 100, '12345678901')$$, 'P0001', null, 'número com 11 caracteres bloqueia');
select throws_ok($$select public.tst_os('c1', 3, 7, 100, '')$$, 'P0001', null, 'número vazio bloqueia');
select lives_ok($$select public.tst_os('c1', 3, 8, 100, '0020', 'b1', 100, '52998224725', 0, 'Revisão', '12345678')$$, 'empenho com 8 caracteres passa');
select throws_ok($$select public.tst_os('c1', 3, 9, 100, '0021', 'b1', 100, '52998224725', 0, 'Revisão', '123456789')$$, 'P0001', null, 'empenho com 9 caracteres bloqueia');
select throws_ok($$select public.tst_os('c1', 3, 9, 100, '0001')$$, 'P0001', 'Já existe uma ordem com este número neste ano.', 'número repetido no ano bloqueia');
select lives_ok($$select public.tst_os('c1', 3, 9, 100, '0022', 'b2')$$, 'outra oficina cadastrada passa');
select throws_ok($$select public.tst_os('c1', 3, 9, 100, '0023', 'b3')$$, 'P0001', null, 'posto não é oficina');
select throws_ok($$select public.tst_os('c1', 3, 9, 100, '0023', 'b4')$$, 'P0001', null, 'oficina de outra entidade');
select lives_ok($$select public.tst_os('c1', 3, 10, 100, '0024', 'b1', 0.01)$$, 'valor de um centavo passa');
select throws_ok($$select public.tst_os('c1', 3, 11, 100, '0025', 'b1', 0)$$, 'P0001', null, 'valor zero bloqueia');
select throws_ok($$select public.tst_os('c1', 3, 11, 100, '0025', 'b1', -1)$$, 'P0001', null, 'valor negativo bloqueia');
select lives_ok($$select public.tst_os('c1', 3, 12, 100, '0026', 'b1', 99999999.99)$$, 'valor máximo do campo passa');
select throws_ok($$select public.tst_os('c1', 3, 13, 100, '0027', 'b1', 100000000.00)$$, 'P0001', null, 'um centavo acima do máximo bloqueia');
select lives_ok($$select public.tst_os('c1', 3, 14, 100, '0028', 'b1', 100, '52998224725', 0, repeat('a', 255))$$, 'serviço com 255 letras passa');
select throws_ok($$select public.tst_os('c1', 3, 15, 100, '0029', 'b1', 100, '52998224725', 0, repeat('a', 256))$$, 'P0001', null, 'serviço com 256 letras bloqueia');
select throws_ok($$select public.tst_os('c1', 3, 15, 100, '0029', 'b1', 100, '52998224725', 0, '')$$, 'P0001', null, 'serviço vazio bloqueia');
select throws_ok($$select public.tst_os('c1', 3, 15, 100, '0029', 'b1', 100, '12345678900')$$, 'P0001', null, 'CPF com dígito errado');
select throws_ok($$select public.tst_os('c1', 3, 15, 100, '0029', 'b1', 100, '11111111111')$$, 'P0001', null, 'CPF de números repetidos');
select lives_ok($$select public.tst_os('c1', 3, 15, 100, '0029', 'b1', 100, '11144477735')$$, 'CPF certo');

-- ---------------------------------------------------------------------------
-- Hodômetro: igual passa, um a menos bloqueia, para trás e para frente
-- ---------------------------------------------------------------------------
select lives_ok($$select public.tst_os('c5', 3, 1, 100, '0030')$$, 'igual ao cadastro passa');
select throws_ok($$select public.tst_os('c5', 3, 2, 99, '0031')$$, 'P0001', null, 'um a menos bloqueia');
select lives_ok($$select public.tst_os('c5', 3, 10, 150, '0032')$$, 'leitura nova');
select throws_ok($$select public.tst_os('c5', 3, 5, 151, '0033')$$, 'P0001', null, 'retroativo acima da leitura mais nova bloqueia');
select lives_ok($$select public.tst_os('c5', 3, 5, 150, '0034')$$, 'retroativo igual à leitura mais nova passa');
select throws_ok($$select public.tst_os('c5', 3, 12, 149, '0035')$$, 'P0001', null, 'depois da leitura mais velha, menor bloqueia');
select throws_ok($$select public.tst_os('c5', 3, 12, 1000000, '0035')$$, 'P0001', null, 'acima de 999.999 bloqueia');

-- A OS conta como leitura do hodômetro da ficha do veículo.
select is((select ultima_leitura from public.veiculos_situacao where id = public.tst_id('c5')), 150, 'a ficha do veículo conta a OS');

-- ---------------------------------------------------------------------------
-- OS com vários veículos
-- ---------------------------------------------------------------------------
select lives_ok($$select public.adicionar_veiculo_os(public.tst_os_id('0001'), public.tst_id('c2'), 100, 250.50, 'Alinhamento')$$, 'segundo veículo na mesma ordem');
select throws_ok($$select public.adicionar_veiculo_os(public.tst_os_id('0001'), public.tst_id('c2'), 100, 250.50, 'Alinhamento')$$,
  'P0001', 'Este veículo já está nesta ordem.', 'o mesmo veículo duas vezes não entra');
select throws_ok($$select public.adicionar_veiculo_os(public.tst_os_id('0001'), public.tst_id('c3'), 100, 10, 'Sem destinação')$$, 'P0001', null, 'veículo sem destinação não entra');
select is((select count(*)::integer from public.os_veiculos where os_id = public.tst_os_id('0001') and cancelado_em is null), 2, 'a ordem tem duas linhas');
select is((select count(distinct referencia)::integer from public.os_veiculos where os_id = public.tst_os_id('0001')), 1, 'todas vão no mês da OS');
select results_eq($$select referencia from public.os_veiculos where os_id = public.tst_os_id('0001') limit 1$$,
  $$select public.tst_ano() * 100 + 3$$, 'a remessa é o mês da OS');

select throws_ok($$select public.retirar_veiculo_da_os((select id from public.os_veiculos where os_id = public.tst_os_id('0001') and veiculo_id = public.tst_id('c2')), 'curto')$$,
  'P0001', null, 'retirar pede motivo');
select lives_ok($$select public.retirar_veiculo_da_os((select id from public.os_veiculos where os_id = public.tst_os_id('0001') and veiculo_id = public.tst_id('c2')), 'veículo lançado por engano')$$, 'retira o veículo errado');
select throws_ok($$select public.retirar_veiculo_da_os((select id from public.os_veiculos where os_id = public.tst_os_id('0001') and veiculo_id = public.tst_id('c1')), 'veículo lançado por engano')$$,
  'P0001', null, 'a última linha não sai: cancela-se a ordem');
select lives_ok($$select public.adicionar_veiculo_os(public.tst_os_id('0001'), public.tst_id('c2'), 100, 250.50, 'Alinhamento')$$, 'o veículo retirado volta');

-- ---------------------------------------------------------------------------
-- Concluir e cancelar
-- ---------------------------------------------------------------------------
select throws_ok($$select public.concluir_ordem_servico(public.tst_os_id('0001'), make_date(public.tst_ano(), 2, 28))$$, 'P0001', null, 'conclusão um dia antes da ordem bloqueia');
select throws_ok($$select public.concluir_ordem_servico(public.tst_os_id('0001'), current_date + 1)$$, 'P0001', null, 'conclusão amanhã bloqueia');
select lives_ok($$select public.concluir_ordem_servico(public.tst_os_id('0001'), make_date(public.tst_ano(), 3, 1))$$, 'conclusão no dia da ordem passa');
select throws_ok($$select public.concluir_ordem_servico(public.tst_os_id('0001'), make_date(public.tst_ano(), 3, 2))$$, 'P0001', null, 'concluir de novo');
select throws_ok($$select public.adicionar_veiculo_os(public.tst_os_id('0001'), public.tst_id('c5'), 150, 10, 'Tarde demais')$$, 'P0001', null, 'ordem concluída não recebe veículo');

select public.tst_entrar('a3');
select throws_ok($$select public.cancelar_ordem_servico(public.tst_os_id('0002'), 'lançada por engano')$$, '42501', null, 'responsável não cancela');
select throws_ok($$select public.concluir_ordem_servico(public.tst_os_id('0002'), make_date(public.tst_ano(), 3, 2))$$, '42501', null, 'responsável não conclui');
select public.tst_entrar('a2');
select throws_ok($$select public.cancelar_ordem_servico(public.tst_os_id('0002'), 'curto')$$, 'P0001', null, 'cancelar pede motivo');
select lives_ok($$select public.cancelar_ordem_servico(public.tst_os_id('0002'), 'lançada por engano')$$, 'gestor cancela');
select throws_ok($$select public.cancelar_ordem_servico((select id from public.ordens_servico where numero = '0002'), 'lançada por engano')$$,
  'P0001', null, 'cancelar de novo');
select is((select count(*)::integer from public.os_veiculos where os_id = (select id from public.ordens_servico where numero = '0002') and cancelado_em is null), 0,
  'cancelar a ordem cancela as linhas');
select lives_ok($$select public.tst_os('c1', 3, 2, 100, '0002')$$, 'o número da ordem cancelada volta a valer');

reset role;
update public.os_veiculos set ja_no_sim = true where os_id = public.tst_os_id('0034');
set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.cancelar_ordem_servico(public.tst_os_id('0034'), 'lançada por engano')$$, 'P0001', null, 'o que já foi ao SIM não cancela');
select throws_ok($$select public.adicionar_veiculo_os(public.tst_os_id('0034'), public.tst_id('c1'), 150, 10, 'Depois do SIM')$$, 'P0001', null, 'o que já foi ao SIM não recebe veículo');

-- ---------------------------------------------------------------------------
-- Trava no abastecimento: OS aberta (c6, hodômetro 100)
-- ---------------------------------------------------------------------------
select lives_ok($$select public.tst_os('c6', 3, 10, 100, '0040')$$, 'abre a OS do c6 em 10/03');
select lives_ok($$select public.tst_abast('c6', 3, 9, 100)$$, 'um dia antes da OS, abastece');
select throws_ok($$select public.tst_abast('c6', 3, 10, 100)$$, 'P0001', null, 'no dia da OS aberta, bloqueia');
select throws_ok($$select public.tst_abast('c6', 3, 20, 100)$$, 'P0001', null, 'depois, com a OS ainda aberta, bloqueia');
select lives_ok($$select public.concluir_ordem_servico(public.tst_os_id('0040'), make_date(public.tst_ano(), 3, 15))$$, 'conclui a OS em 15/03');
select throws_ok($$select public.tst_abast('c6', 3, 14, 100)$$, 'P0001', null, 'um dia antes da conclusão, bloqueia');
select lives_ok($$select public.tst_abast('c6', 3, 15, 110)$$, 'no dia da conclusão, passa');
select lives_ok($$select public.tst_abast('c6', 3, 16, 120)$$, 'depois da conclusão, passa');
select lives_ok($$select public.tst_os('c6', 3, 25, 120, '0041')$$, 'abre outra OS do c6 em 25/03');
select throws_ok($$select public.tst_abast('c6', 3, 26, 130)$$, 'P0001', null, 'com a outra OS aberta, bloqueia');
select lives_ok($$select public.cancelar_ordem_servico(public.tst_os_id('0041'), 'aberta por engano no c6')$$, 'cancela a outra OS');
select lives_ok($$select public.tst_abast('c6', 3, 26, 130)$$, 'OS cancelada não segura o abastecimento');
select lives_ok($$select public.cancelar_ordem_servico(public.tst_os_id('0040'), 'concluída e depois cancelada')$$, 'ordem concluída também se cancela');

-- ---------------------------------------------------------------------------
-- Leitura e escrita direta
-- ---------------------------------------------------------------------------
select throws_ok($$insert into public.ordens_servico (entidade_id, numero, data_os, exercicio, fornecedor_id, empenho_numero, empenho_data,
  cpf_responsavel, nome_responsavel) values (public.tst_id('0a'), '9999', current_date, 2026, public.tst_id('b1'), '1', current_date,
  '52998224725', 'Nome')$$, '42501', null, 'não insere OS direto');
select throws_ok($$insert into public.os_veiculos (entidade_id, os_id, veiculo_id, destinacao_id, data, odometro, valor_total, descricao, referencia)
  values (public.tst_id('0a'), public.tst_os_id('0001'), public.tst_id('c1'), public.tst_id('d1'), current_date, 1, 1, 'x', 202601)$$,
  '42501', null, 'não insere linha direto');
select throws_ok($$update public.ordens_servico set empenho_numero = '1'$$, '42501', null, 'não altera OS direto');
select throws_ok($$update public.os_veiculos set valor_total = 1$$, '42501', null, 'não altera linha direto');
select throws_ok($$delete from public.ordens_servico$$, '42501', null, 'não apaga OS');
select throws_ok($$delete from public.os_veiculos$$, '42501', null, 'não apaga linha');
select isnt_empty('select 1 from public.ordens_servico', 'gestor lê as ordens');
select isnt_empty('select 1 from public.os_veiculos', 'gestor lê as linhas');
select public.tst_entrar('a5');
select isnt_empty('select 1 from public.ordens_servico', 'controle interno lê as ordens');
select public.tst_entrar('a3');
select isnt_empty('select 1 from public.ordens_servico', 'responsável lê as ordens da sua secretaria');
select isnt_empty('select 1 from public.os_veiculos', 'responsável lê as linhas da sua secretaria');
select public.tst_entrar('a4');
select is_empty('select 1 from public.ordens_servico', 'responsável de outra secretaria não lê as ordens');
select is_empty('select 1 from public.os_veiculos', 'responsável de outra secretaria não lê as linhas');
select public.tst_entrar('b2');
select is_empty('select 1 from public.ordens_servico', 'outra entidade não lê as ordens');
select is_empty('select 1 from public.os_veiculos', 'outra entidade não lê as linhas');

reset role;
select ok(not exists (select 1 from public.auditoria where alvo_tabela in ('ordens_servico', 'os_veiculos')
  and (depois ? 'cpf_responsavel' or depois ? 'nome_responsavel')), 'CPF e nome do responsável não vão para a trilha');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'ordens_servico' and acao = 'ordens_servico.insert'$$, 'a ordem fica na trilha');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'os_veiculos' and acao = 'os_veiculos.update'$$, 'o cancelamento fica na trilha');

select * from finish();
rollback;
