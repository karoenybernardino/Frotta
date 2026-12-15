-- Abastecimento (Etapa 4a): cada trava no limite exato e o isolamento. Tudo fictício, ROLLBACK no fim.
-- A prova de dois lançamentos ao mesmo tempo é scripts/teste-concorrencia.sh (precisa de duas conexões).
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
  'public.lancar_abastecimento(uuid, date, time, integer, text, text, numeric, numeric, numeric, text, uuid, text, text, text, text[])',
  'public.cancelar_abastecimento(uuid, text)']) f;
select table_privs_are('public', 'abastecimentos', 'authenticated', array['SELECT'], 'só leitura direta');

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','a5','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','a5','b2']) p;
insert into public.municipios values ('991', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '991', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '991', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values (public.tst_id('0a'), 'combustivel', true, 'contrato');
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
  (public.tst_id('e0'), public.tst_id('0a'), public.tst_ano(), '10', 'Saúde Fictícia'),
  (public.tst_id('e1'), public.tst_id('0a'), public.tst_ano() + 1, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id) values
  (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e0'), '1001', 'Hospital', public.tst_id('d1')),
  (public.tst_id('f2'), public.tst_id('0a'), public.tst_id('e1'), '1001', 'Hospital', public.tst_id('d1'));
-- p1 posto, p2 posto, ad administradora, of oficina; ox posto de outra entidade.
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome) values
  (public.tst_id('b1'), public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício Um'),
  (public.tst_id('b2'), public.tst_id('0a'), 'administradora', '1', '00000000000272', 'Administradora Fictícia'),
  (public.tst_id('b3'), public.tst_id('0a'), 'oficina', '1', '00000000000353', 'Oficina Fictícia'),
  (public.tst_id('b4'), public.tst_id('0b'), 'posto', '1', '00000000000434', 'Posto Fictício Alheio');

-- c1 diesel, tanque 60 L; c2 flex; c3 sem destinação; c4 gasolina; c5 destinado no ano corrente; c6 baixado em 30/06.
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, capacidade_tanque)
select public.tst_id(x.id), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, x.comb, 'Z', 'P', make_date(public.tst_ano(), 1, 2), 100, x.tanque
from (values ('c1', 'D', 60), ('c2', 'F', 60), ('c3', 'D', 60), ('c4', 'G', null::integer), ('c5', 'D', 60), ('c6', 'D', 60)) x(id, comb, tanque);
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
select public.tst_id('d' || right(v, 1)), public.tst_id('0a'), public.tst_id(v), public.tst_id('f1'), public.tst_ano(),
  make_date(public.tst_ano(), 1, 10), 100, '2', public.tst_ano() * 100 + 1
from unnest(array['c1', 'c2', 'c4', 'c6']) v;
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
values (public.tst_id('d5'), public.tst_id('0a'), public.tst_id('c5'), public.tst_id('f2'), public.tst_ano() + 1,
  make_date(public.tst_ano() + 1, 1, 1), 100, '2', (public.tst_ano() + 1) * 100 + 1);
insert into public.baixas (entidade_id, veiculo_id, destinacao_id, data, motivo, odometro)
values (public.tst_id('0a'), public.tst_id('c6'), public.tst_id('d6'), make_date(public.tst_ano(), 6, 30), '5', 100);

-- Mês e dia no ano passado; litros e quilômetros; forma de pagamento; fornecedor; combustível.
create function public.tst_abast(
  p_veiculo text, p_mes integer, p_dia integer, p_km integer, p_litros numeric default 40,
  p_pgto text default '1', p_forn text default 'b1', p_comb text default 'D', p_cpf text default '52998224725'
) returns uuid language sql as $$
  select public.lancar_abastecimento(public.tst_id(p_veiculo), make_date(public.tst_ano(), p_mes, p_dia), null, p_km,
    p_comb, '1', p_litros, 5.00, round(p_litros * 5.00, 2), p_pgto, public.tst_id(p_forn), p_cpf, 'Servidor Fictício', '', '{}')
$$;
grant execute on function public.tst_abast(text, integer, integer, integer, numeric, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Quem pode lançar
-- ---------------------------------------------------------------------------
set local role authenticated;
select public.tst_entrar('b2');
select throws_ok($$select public.tst_abast('c1', 3, 1, 100)$$, '42501', null, 'outra entidade não lança (módulo desligado nela)');
select public.tst_entrar('a4');
select throws_ok($$select public.tst_abast('c1', 3, 1, 100)$$, '42501', null, 'responsável de outra secretaria não lança');
select public.tst_entrar('a5');
select throws_ok($$select public.tst_abast('c1', 3, 1, 100)$$, '42501', null, 'controle interno só lê');

reset role;
update public.entidade_modulos set ativo = false where entidade_id = public.tst_id('0a');
set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.tst_abast('c1', 3, 1, 100)$$, '42501', 'módulo desligado', 'módulo desligado recusa no banco');
reset role;
update public.entidade_modulos set ativo = true where entidade_id = public.tst_id('0a');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Destinação ativa (gestor geral)
-- ---------------------------------------------------------------------------
select public.tst_entrar('a2');
select throws_ok($$select public.tst_abast('c3', 3, 1, 100)$$, 'P0001', null, 'sem destinação bloqueia');
select throws_ok($$select public.tst_abast('c1', 1, 9, 100)$$, 'P0001', null, 'um dia antes da inclusão bloqueia');
select lives_ok($$select public.tst_abast('c1', 1, 10, 100)$$, 'no dia da inclusão passa');
select lives_ok($$select public.tst_abast('c6', 6, 30, 100)$$, 'no dia da baixa passa');
select throws_ok($$select public.tst_abast('c6', 7, 1, 100)$$, 'P0001', null, 'um dia depois da baixa bloqueia');
select throws_ok($$select public.lancar_abastecimento(public.tst_id('c1'), current_date + 1, null, 100, 'D', '1', 40, 5, 200, '1',
  public.tst_id('b1'), '52998224725', 'Servidor Fictício', '', '{}')$$, 'P0001', null, 'amanhã bloqueia');
select lives_ok($$select public.lancar_abastecimento(public.tst_id('c5'), (now() at time zone 'America/Fortaleza')::date, null, 100,
  'D', '1', 40, 5, 200, '1', public.tst_id('b1'), '52998224725', 'Servidor Fictício', '', '{}')$$, 'hoje passa (destinação do ano corrente)');

-- ---------------------------------------------------------------------------
-- Hodômetro: igual passa, menor bloqueia, para trás e para frente
-- ---------------------------------------------------------------------------
select lives_ok($$select public.tst_abast('c1', 3, 1, 100)$$, 'igual ao cadastro passa');
select throws_ok($$select public.tst_abast('c1', 3, 1, 99)$$, 'P0001', null, 'um a menos bloqueia');
select lives_ok($$select public.tst_abast('c1', 3, 10, 150)$$, 'leitura nova');
select throws_ok($$select public.tst_abast('c1', 3, 5, 151)$$, 'P0001', null, 'retroativo acima da leitura mais nova bloqueia');
select lives_ok($$select public.tst_abast('c1', 3, 5, 150)$$, 'retroativo igual à leitura mais nova passa');
select throws_ok($$select public.tst_abast('c1', 3, 10, 150)$$, 'P0001', 'Já existe abastecimento deste veículo neste dia com este hodômetro.', 'mesmo dia e hodômetro');
select throws_ok($$select public.tst_abast('c1', 3, 10, 149)$$, 'P0001', null, 'mesmo dia, hodômetro menor');
select lives_ok($$select public.tst_abast('c1', 3, 10, 151)$$, 'mesmo dia, hodômetro maior');
select results_eq($$select referencia from public.abastecimentos where veiculo_id = public.tst_id('c1') and data = make_date(public.tst_ano(), 3, 10) and odometro = 151$$,
  $$select public.tst_ano() * 100 + 3$$, 'vai na remessa do mês');

-- ---------------------------------------------------------------------------
-- Tanque, combustível, pagamento e servidor
-- ---------------------------------------------------------------------------
select lives_ok($$select public.tst_abast('c1', 3, 12, 200, 60.000)$$, 'litros igual ao tanque passa');
select throws_ok($$select public.tst_abast('c1', 3, 13, 260, 60.001)$$, 'P0001', null, 'um milésimo acima do tanque bloqueia');
select lives_ok($$select public.tst_abast('c4', 3, 12, 100, 500, '1', 'b1', 'G')$$, 'sem capacidade no cadastro não trava');

select throws_ok($$select public.tst_abast('c1', 3, 14, 300, 40, '1', 'b1', 'G')$$, 'P0001', null, 'diesel cadastrado não aceita gasolina');
select lives_ok($$select public.tst_abast('c2', 3, 14, 100, 40, '1', 'b1', 'G')$$, 'flex aceita gasolina');
select lives_ok($$select public.tst_abast('c2', 3, 15, 200, 40, '1', 'b1', 'E')$$, 'flex aceita etanol');
select throws_ok($$select public.tst_abast('c2', 3, 16, 300, 40, '1', 'b1', 'D')$$, 'P0001', null, 'flex não aceita diesel');
select throws_ok($$select public.tst_abast('c4', 3, 16, 200, 40, '1', 'b1', 'E')$$, 'P0001', null, 'gasolina cadastrada não aceita etanol');

select throws_ok($$select public.tst_abast('c1', 3, 17, 300, 40, '2', 'b1')$$, 'P0001', null, 'cartão combustível exige a administradora');
select lives_ok($$select public.tst_abast('c1', 3, 17, 300, 40, '2', 'b2')$$, 'cartão combustível com administradora');
select throws_ok($$select public.tst_abast('c1', 3, 18, 400, 40, '1', 'b2')$$, 'P0001', null, 'autorização exige posto');
select lives_ok($$select public.tst_abast('c1', 3, 18, 400, 40, '3', 'b1')$$, 'cartão corporativo com posto');
select lives_ok($$select public.tst_abast('c1', 3, 19, 500, 40, '3', 'b2')$$, 'cartão corporativo com administradora');
select throws_ok($$select public.tst_abast('c1', 3, 20, 600, 40, '1', 'b3')$$, 'P0001', null, 'oficina não abastece');
select throws_ok($$select public.tst_abast('c1', 3, 20, 600, 40, '1', 'b4')$$, 'P0001', null, 'fornecedor de outra entidade');

select throws_ok($$select public.tst_abast('c1', 3, 21, 700, 40, '1', 'b1', 'D', '12345678900')$$, 'P0001', null, 'CPF com dígito errado');
select throws_ok($$select public.tst_abast('c1', 3, 21, 700, 40, '1', 'b1', 'D', '11111111111')$$, 'P0001', null, 'CPF de números repetidos');
select lives_ok($$select public.tst_abast('c1', 3, 21, 700, 40, '1', 'b1', 'D', '11144477735')$$, 'CPF certo');

-- ---------------------------------------------------------------------------
-- Cancelar
-- ---------------------------------------------------------------------------
select lives_ok($$select public.tst_abast('c1', 3, 22, 800)$$, 'gestor lança');
select public.tst_entrar('a3');
select throws_ok($$select public.tst_abast('c1', 3, 24, 900)$$, '42501', null, 'responsável da secretaria só lê');
select throws_ok($$select public.cancelar_abastecimento((select id from public.abastecimentos where odometro = 800), 'lançado por engano')$$,
  '42501', null, 'responsável não cancela');
select public.tst_entrar('a2');
select throws_ok($$select public.cancelar_abastecimento((select id from public.abastecimentos where odometro = 800), 'curto')$$,
  'P0001', null, 'cancelar pede motivo');
select lives_ok($$select public.cancelar_abastecimento((select id from public.abastecimentos where odometro = 800), 'lançado por engano')$$, 'gestor cancela');
select throws_ok($$select public.cancelar_abastecimento((select id from public.abastecimentos where odometro = 800), 'lançado por engano')$$,
  'P0001', null, 'cancelar de novo');
select lives_ok($$select public.tst_abast('c1', 3, 22, 750)$$, 'o cancelado sai das contas: 750 passa, mesmo abaixo dele');
select lives_ok($$select public.tst_abast('c1', 3, 22, 800)$$, 'e libera o dia e o hodômetro');

reset role;
update public.abastecimentos set ja_no_sim = true where odometro = 150 and data = make_date(public.tst_ano(), 3, 5);
set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.cancelar_abastecimento((select id from public.abastecimentos where odometro = 150 and data = make_date(public.tst_ano(), 3, 5)), 'lançado por engano')$$,
  'P0001', null, 'o que já foi ao SIM não cancela');

-- ---------------------------------------------------------------------------
-- Leitura e escrita direta
-- ---------------------------------------------------------------------------
select throws_ok($$insert into public.abastecimentos (entidade_id, veiculo_id, destinacao_id, fornecedor_id, data, odometro, combustivel,
  unidade_medida, quantidade, preco_unitario, valor_total, tipo_pagamento, cpf_responsavel, nome_responsavel, referencia)
  values (public.tst_id('0a'), public.tst_id('c1'), public.tst_id('d1'), public.tst_id('b1'), current_date, 1, 'D', '1', 1, 1, 1, '1',
  '52998224725', 'Nome', 202601)$$, '42501', null, 'não insere direto');
select throws_ok($$update public.abastecimentos set quantidade = 1$$, '42501', null, 'não altera direto');
select throws_ok($$delete from public.abastecimentos$$, '42501', null, 'não apaga');
select isnt_empty('select 1 from public.abastecimentos', 'gestor lê');
select public.tst_entrar('a3');
select isnt_empty('select 1 from public.abastecimentos', 'responsável lê o da sua secretaria');
select public.tst_entrar('a4');
select is_empty('select 1 from public.abastecimentos', 'responsável de outra secretaria não lê');
select public.tst_entrar('b2');
select is_empty('select 1 from public.abastecimentos', 'outra entidade não lê');

reset role;
select ok(not exists (select 1 from public.auditoria where alvo_tabela = 'abastecimentos'
  and (depois ? 'cpf_responsavel' or depois ? 'nome_responsavel')), 'CPF e nome do servidor não vão para a trilha');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'abastecimentos' and acao = 'abastecimentos.insert'$$, 'o lançamento fica na trilha');

select * from finish();
rollback;
