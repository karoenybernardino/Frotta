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

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array[
  'public.fechar_mes(integer, jsonb)', 'public.reabrir_mes(integer, text)',
  'public.registrar_entrega(integer, text, date)', 'public.registrar_pacote(integer, text, text, jsonb)']) f;
select table_privs_are('public', 'fechamentos', 'authenticated', array['SELECT'], 'fechamentos: só leitura direta');
select table_privs_are('public', 'pacotes_sim', 'authenticated', array['SELECT'], 'pacotes: só leitura direta');
select table_privs_are('public', 'fechamentos', 'anon', array[]::text[], 'fechamentos: anon sem privilégio');
select table_privs_are('public', 'pacotes_sim', 'anon', array[]::text[], 'pacotes: anon sem privilégio');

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


create function public.tst_resumo() returns jsonb language sql immutable as
  $$ select '[{"tabela":"994","registros":1,"sha256":"aaaa"}]'::jsonb $$;
create function public.tst_mes(p_mes integer) returns integer language sql stable as
  $$ select public.tst_ano() * 100 + p_mes $$;
create function public.tst_mes_atual() returns integer language sql stable as
  $$ select to_char(now() at time zone 'America/Fortaleza', 'YYYYMM')::integer $$;
grant execute on function public.tst_resumo(), public.tst_mes(integer), public.tst_mes_atual() to authenticated;

-- Lançamentos de março e de abril, antes de qualquer fechamento.
set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.tst_os('c2', 3, 1, 100, '0001')$$, 'OS de março antes do fechamento');
select lives_ok($$select public.tst_abast('c1', 3, 5, 150)$$, 'abastecimento de março antes do fechamento');
select lives_ok($$select public.tst_abast('c1', 3, 6, 160)$$, 'segundo abastecimento de março');

-- Quem fecha
select public.tst_entrar('a5');
select throws_ok($$select public.fechar_mes(public.tst_mes(3), public.tst_resumo())$$, '42501', null, 'controle interno não fecha');
select public.tst_entrar('a3');
select throws_ok($$select public.fechar_mes(public.tst_mes(3), public.tst_resumo())$$, '42501', null, 'responsável da secretaria não fecha');
select public.tst_entrar('a2');
select throws_ok($$select public.fechar_mes(public.tst_mes_atual(), public.tst_resumo())$$, 'P0001',
  'O mês ainda não terminou. Feche depois do último dia.', 'mês corrente não fecha');
select throws_ok($$select public.fechar_mes(public.tst_mes_atual() + 100, public.tst_resumo())$$, 'P0001', null, 'mês futuro não fecha');
select throws_ok($$select public.fechar_mes(202613, public.tst_resumo())$$, 'P0001', null, 'mês 13 não fecha');
select throws_ok($$select public.fechar_mes(public.tst_mes(3), '{"a":1}'::jsonb)$$, 'P0001', null, 'resumo que não é lista não passa');
select lives_ok($$select public.fechar_mes(public.tst_mes(3), public.tst_resumo())$$, 'gestor fecha março');
select throws_ok($$select public.fechar_mes(public.tst_mes(3), public.tst_resumo())$$, 'P0001', 'Este mês já está fechado.', 'não fecha duas vezes');

-- A trava do mês
select throws_ilike($$select public.tst_abast('c1', 3, 20, 200)$$, 'O mês 03/%está fechado%', 'abastecimento em mês fechado recusa');
select throws_ilike($$select public.tst_os('c2', 3, 21, 200, '0002')$$, 'O mês 03/%está fechado%', 'OS em mês fechado recusa');
select throws_ilike($$select public.cancelar_abastecimento(
  (select id from public.abastecimentos where odometro = 150), 'Lançado por engano na data')$$, 'O mês 03/%está fechado%',
  'cancelar abastecimento de mês fechado recusa');
select throws_ilike($$select public.cancelar_ordem_servico(public.tst_os_id('0001'), 'Lançada por engano na data')$$,
  'O mês 03/%está fechado%', 'cancelar OS de mês fechado recusa');
select throws_ilike($$select public.destinar(public.tst_id('c3'), public.tst_id('f1'), make_date(public.tst_ano(), 3, 15), 100, '2')$$,
  'O mês 03/%está fechado%', 'destinação em mês fechado recusa');
select lives_ok($$select public.tst_abast('c1', 4, 5, 300)$$, 'abril segue aberto');
select lives_ok($$select public.tst_os('c1', 4, 6, 310, '0003')$$, 'OS de abril segue aberta');

-- Reabrir
select throws_ok($$select public.reabrir_mes(public.tst_mes(3), 'curto')$$, 'P0001', 'Explique o motivo (pelo menos 10 letras).', 'reabrir exige motivo');
select throws_ok($$select public.reabrir_mes(public.tst_mes(5), 'Motivo bem explicado')$$, 'P0001', 'Este mês não está fechado.', 'reabrir mês que não está fechado');
select public.tst_entrar('a5');
select throws_ok($$select public.reabrir_mes(public.tst_mes(3), 'Motivo bem explicado')$$, '42501', null, 'controle interno não reabre');
select public.tst_entrar('b2');
select throws_ok($$select public.reabrir_mes(public.tst_mes(3), 'Motivo bem explicado')$$, 'P0001', 'Este mês não está fechado.', 'outra entidade não reabre o mês de A');
select public.tst_entrar('a2');
select lives_ok($$select public.reabrir_mes(public.tst_mes(3), 'Faltou lançar um abastecimento')$$, 'gestor reabre março');
select lives_ok($$select public.tst_abast('c1', 3, 20, 200)$$, 'mês reaberto aceita lançamento');
select lives_ok($$select public.fechar_mes(public.tst_mes(3), public.tst_resumo())$$, 'fecha março de novo');
select is((select count(*)::integer from public.fechamentos where referencia = public.tst_mes(3)), 2, 'a reabertura fica como história');

-- Pacote e entrega
select lives_ok($$select public.registrar_pacote(public.tst_mes(3), 'frotta-992-P-' || public.tst_mes(3) || '.zip', repeat('a', 64), public.tst_resumo())$$,
  'registra o pacote do mês fechado');
select throws_ok($$select public.registrar_pacote(public.tst_mes(3), '../x.zip', repeat('a', 64), public.tst_resumo())$$, 'P0001', null, 'nome com caminho não passa');
select throws_ok($$select public.registrar_pacote(public.tst_mes(3), 'x.zip', 'curto', public.tst_resumo())$$, 'P0001', null, 'hash que não é SHA-256 não passa');
select throws_ok($$select public.registrar_pacote(public.tst_mes(6), 'x.zip', repeat('a', 64), public.tst_resumo())$$, 'P0001', 'Este mês não está fechado.', 'sem fechamento não registra pacote');
select throws_ok($$select public.registrar_entrega(public.tst_mes(3), 'X', current_date)$$, 'P0001', null, 'nome curto não passa');
select throws_ok($$select public.registrar_entrega(public.tst_mes(3), 'Servidor Fictício', current_date + 1)$$, 'P0001', null, 'entrega amanhã não passa');
select throws_ok($$select public.registrar_entrega(public.tst_mes(3), 'Servidor Fictício', current_date - 400)$$, 'P0001', null, 'entrega antes do fechamento não passa');
select public.tst_entrar('a5');
select throws_ok($$select public.registrar_entrega(public.tst_mes(3), 'Servidor Fictício', current_date)$$, '42501', null, 'controle interno não registra entrega');
select public.tst_entrar('a2');
select lives_ok($$select public.registrar_entrega(public.tst_mes(3), 'Servidor Fictício', current_date)$$, 'gestor registra a entrega no dia do fechamento');
select throws_ok($$select public.registrar_entrega(public.tst_mes(3), 'Servidor Fictício', current_date)$$, 'P0001', 'A entrega deste mês já foi registrada.', 'entrega não se repete');
select throws_ok($$select public.reabrir_mes(public.tst_mes(3), 'Motivo bem explicado')$$, 'P0001',
  'Este mês já foi entregue à contabilidade. A correção é por requerimento ao TCE.', 'mês entregue não reabre');
select throws_ilike($$select public.tst_abast('c1', 3, 25, 250)$$, 'O mês 03/%está fechado%', 'mês entregue segue travado');

-- Só leitura direta e isolamento
select throws_ok($$insert into public.fechamentos (entidade_id, referencia, resumo) values (public.tst_id('0a'), 202401, '[]')$$, '42501', null, 'não insere fechamento direto');
select throws_ok($$update public.fechamentos set situacao = 'fechado'$$, '42501', null, 'não altera fechamento direto');
select throws_ok($$delete from public.fechamentos$$, '42501', null, 'não apaga fechamento');
select throws_ok($$insert into public.pacotes_sim (entidade_id, fechamento_id, nome, sha256, resumo)
  select entidade_id, id, 'x.zip', repeat('a', 64), '[]' from public.fechamentos limit 1$$, '42501', null, 'não insere pacote direto');
select throws_ok($$delete from public.pacotes_sim$$, '42501', null, 'não apaga pacote');
select isnt_empty('select 1 from public.fechamentos', 'gestor lê os fechamentos');
select isnt_empty('select 1 from public.pacotes_sim', 'gestor lê os pacotes');
select public.tst_entrar('a5');
select isnt_empty('select 1 from public.fechamentos', 'controle interno lê os fechamentos');
select public.tst_entrar('a3');
select is_empty('select 1 from public.fechamentos', 'responsável da secretaria não lê fechamentos');
select is_empty('select 1 from public.pacotes_sim', 'responsável da secretaria não lê pacotes');
select public.tst_entrar('b2');
select is_empty('select 1 from public.fechamentos', 'outra entidade não lê fechamentos');
select is_empty('select 1 from public.pacotes_sim', 'outra entidade não lê pacotes');

reset role;
select ok(not exists (select 1 from public.auditoria where alvo_tabela = 'fechamentos' and depois ? 'recebedor_nome'),
  'o nome de quem recebeu não vai para a trilha');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'fechamentos' and acao = 'fechamentos.insert'$$, 'o fechamento fica na trilha');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'fechamentos' and acao = 'fechamentos.update'$$, 'a reabertura e a entrega ficam na trilha');
-- Importação já enviada passa em mês fechado (veio com ja_no_sim).
select lives_ok($$insert into public.veiculos (entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, ja_no_sim) values (public.tst_id('0a'), 'M', 'Importado', 2020, 2020, 'D', 'Z', 'P', make_date(public.tst_ano(), 3, 2), 1, true)$$,
  'veículo já enviado entra em mês fechado');
select throws_ilike($$insert into public.veiculos (entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro) values (public.tst_id('0a'), 'M', 'Novo', 2020, 2020, 'D', 'Z', 'P', make_date(public.tst_ano(), 3, 2), 1)$$,
  'O mês 03/%está fechado%', 'veículo novo em mês fechado recusa');

select * from finish();
rollback;
