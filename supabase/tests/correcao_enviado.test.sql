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
  'public.registrar_correcao(text, uuid, jsonb, text)', 'public.protocolar_correcao(uuid, text, date)',
  'public.decidir_correcao(uuid, boolean, text)', 'public.desistir_correcao(uuid, text)']) f;
select table_privs_are('public', 'correcoes_sim', 'authenticated', array['SELECT'], 'correções: só leitura direta');
select table_privs_are('public', 'correcoes_sim', 'anon', array[]::text[], 'correções: anon sem privilégio');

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




create function public.tst_resumo() returns jsonb language sql immutable as $$ select '[]'::jsonb $$;
create function public.tst_mes(p_mes integer) returns integer language sql stable as $$ select public.tst_ano() * 100 + p_mes $$;
create function public.tst_abast_id(p_km integer) returns uuid language sql stable as
  $$ select id from public.abastecimentos where odometro = p_km and cancelado_em is null $$;
create function public.tst_linha_id(p_numero text) returns uuid language sql stable as
  $$ select l.id from public.os_veiculos l join public.ordens_servico o on o.id = l.os_id where o.numero = p_numero and l.cancelado_em is null $$;
create function public.tst_corr(p_tabela text, p_original uuid, p_depois jsonb, p_motivo text default 'O servidor digitou o hodômetro errado no posto')
  returns uuid language sql as $$ select public.registrar_correcao(p_tabela, p_original, p_depois, p_motivo) $$;
grant execute on function public.tst_resumo(), public.tst_mes(integer), public.tst_abast_id(integer), public.tst_linha_id(text),
  public.tst_corr(text, uuid, jsonb, text) to authenticated;

set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.tst_abast('c1', 3, 5, 150)$$, 'abastecimento de março');
select lives_ok($$select public.tst_abast('c1', 4, 5, 300)$$, 'abastecimento de abril');
select lives_ok($$select public.tst_os('c2', 3, 1, 100, '0001')$$, 'OS de março');

-- Antes do envio: recusa.
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 140}')$$, 'P0001',
  'Este lançamento ainda não foi enviado. Cancele e lance de novo.', 'mês aberto não tem requerimento');
select lives_ok($$select public.fechar_mes(public.tst_mes(3), public.tst_resumo())$$, 'fecha março');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 140}')$$, 'P0001',
  'Este lançamento ainda não foi enviado. Cancele e lance de novo.', 'mês só fechado, sem entrega, ainda não é enviado');
select lives_ok($$select public.registrar_entrega(public.tst_mes(3), 'Servidor Fictício', current_date)$$, 'entrega março');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(300), '{"odometro": 290}')$$, 'P0001', null, 'abril, aberto, segue recusando');

-- Quem registra
select public.tst_entrar('a5');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 140}')$$, '42501', null, 'controle interno não registra');
select public.tst_entrar('a3');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 140}')$$, '42501', null, 'responsável da secretaria não registra');
select public.tst_entrar('b2');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 140}')$$, '42501', null, 'outra entidade não alcança o lançamento');
select public.tst_entrar('a2');

-- Regras do pedido
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 140}', 'curto')$$, 'P0001',
  'Explique o motivo (pelo menos 20 letras).', 'motivo curto recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"fornecedor_id": "x"}')$$, 'P0001',
  'O campo fornecedor_id não muda por esta tela.', 'fornecedor tem cadeado');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 150}')$$, 'P0001',
  'Nada mudou em relação ao que foi enviado.', 'sem mudança recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": -1}')$$, 'P0001', null, 'hodômetro negativo recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 1000000}')$$, 'P0001', null, 'hodômetro acima do limite recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"valor_total": 0}')$$, 'P0001', null, 'valor zero recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": "abc"}')$$, 'P0001', null, 'texto no lugar de número recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"data": "31/02/2026"}')$$, 'P0001', null, 'data inválida recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"cpf_responsavel": "11111111111"}')$$, 'P0001', 'O CPF do servidor não é válido.', 'CPF inválido recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": null}')$$, 'P0001', null, 'valor nulo recusa');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '[1]')$$, 'P0001', 'Informe os campos corrigidos.', 'lista no lugar do objeto recusa');
select throws_ok($$select public.tst_corr('996', public.tst_abast_id(150), '{"odometro": 140}')$$, 'P0001', 'Tabela não corrigível por requerimento.', 'tabela fora da 994 e 995 recusa');
select throws_ok($$select public.tst_corr('994', gen_random_uuid(), '{"odometro": 140}')$$, '42501', null, 'lançamento que não existe recusa');

-- Fluxo: registrada, protocolada, aceita
select lives_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 145, "nome_responsavel": "Servidor Corrigido"}')$$, 'registra a correção da 994');
select throws_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 146}')$$, 'P0001',
  'Este lançamento já tem uma correção em aberto.', 'duas em aberto recusam');
select is((select odometro from public.abastecimentos where id = public.tst_abast_id(150)), 150, 'o original continua como foi enviado');
select is((select (antes ->> 'odometro')::integer from public.correcoes_sim limit 1), 150, 'o antes guarda o original');
select is((select (depois ->> 'odometro')::integer from public.correcoes_sim limit 1), 145, 'o depois guarda a correção');
select is((select depois ->> 'nome_responsavel' from public.correcoes_sim limit 1), 'Servidor Corrigido', 'o depois leva o nome corrigido');
select is((select depois ->> 'quantidade' from public.correcoes_sim limit 1), (select antes ->> 'quantidade' from public.correcoes_sim limit 1),
  'campo que não mudou segue igual');
select throws_ok($$select public.decidir_correcao((select id from public.correcoes_sim limit 1), true, 'O TCE aceitou o pedido')$$, 'P0001',
  'Registre o protocolo do TCE antes da resposta.', 'não decide antes de protocolar');
select throws_ok($$select public.protocolar_correcao((select id from public.correcoes_sim limit 1), 'X', current_date)$$, 'P0001', null, 'protocolo curto recusa');
select throws_ok($$select public.protocolar_correcao((select id from public.correcoes_sim limit 1), 'TCE-2026-001', current_date + 1)$$, 'P0001', null, 'protocolo amanhã recusa');
select public.tst_entrar('a5');
select throws_ok($$select public.protocolar_correcao((select id from public.correcoes_sim limit 1), 'TCE-2026-001', current_date)$$, '42501', null, 'controle interno não protocola');
select public.tst_entrar('a2');
select lives_ok($$select public.protocolar_correcao((select id from public.correcoes_sim limit 1), 'TCE-2026-001', current_date)$$, 'protocola');
select throws_ok($$select public.protocolar_correcao((select id from public.correcoes_sim limit 1), 'TCE-2026-002', current_date)$$, 'P0001', null, 'não protocola duas vezes');
select throws_ok($$select public.decidir_correcao((select id from public.correcoes_sim limit 1), true, 'curto')$$, 'P0001', null, 'resposta curta recusa');
select lives_ok($$select public.decidir_correcao((select id from public.correcoes_sim limit 1), true, 'O TCE aceitou o pedido')$$, 'aceita');
select is((select situacao from public.correcoes_sim limit 1), 'aceita', 'situação aceita');
select throws_ok($$select public.desistir_correcao((select id from public.correcoes_sim limit 1), 'Mudei de ideia sobre o pedido')$$, 'P0001',
  'Esta correção já foi encerrada.', 'aceita não se retira');
select is((select odometro from public.abastecimentos where id = public.tst_abast_id(150)), 150, 'aceita ou não, o original não muda');

-- Recusada e retirada liberam novo pedido; 995
select lives_ok($$select public.tst_corr('994', public.tst_abast_id(150), '{"odometro": 148}')$$, 'depois de encerrada, novo pedido passa');
select lives_ok($$select public.desistir_correcao((select id from public.correcoes_sim where situacao = 'registrada'), 'Pedido feito por engano no sistema')$$, 'retira a registrada');
select lives_ok($$select public.tst_corr('995', public.tst_linha_id('0001'), '{"valor_total": "250.50", "descricao": "Revisão de freios e troca de óleo"}')$$, 'registra a correção da 995');
select throws_ok($$select public.tst_corr('995', public.tst_linha_id('0001'), '{"numero": "9"}')$$, 'P0001', null, 'número da OS não muda por aqui');
select lives_ok($$select public.protocolar_correcao((select id from public.correcoes_sim where tabela = '995'), 'TCE-2026-010', current_date)$$, 'protocola a da 995');
select lives_ok($$select public.decidir_correcao((select id from public.correcoes_sim where tabela = '995'), false, 'O TCE pediu documento de apoio')$$, 'recusada');
select is((select situacao from public.correcoes_sim where tabela = '995'), 'recusada', 'situação recusada');

-- Só leitura direta e isolamento
select throws_ok($$insert into public.correcoes_sim (entidade_id, tabela, original_id, veiculo_id, referencia, antes, depois, motivo)
  values (public.tst_id('0a'), '994', gen_random_uuid(), public.tst_id('c1'), 202603, '{}', '{}', 'Motivo bem longo para o teste')$$, '42501', null, 'não insere direto');
select throws_ok($$update public.correcoes_sim set situacao = 'aceita'$$, '42501', null, 'não altera direto');
select throws_ok($$delete from public.correcoes_sim$$, '42501', null, 'não apaga');
select isnt_empty('select 1 from public.correcoes_sim', 'gestor lê as correções');
select public.tst_entrar('a5');
select isnt_empty('select 1 from public.correcoes_sim', 'controle interno lê as correções');
select public.tst_entrar('a3');
select is_empty('select 1 from public.correcoes_sim', 'responsável da secretaria não lê');
select public.tst_entrar('b2');
select is_empty('select 1 from public.correcoes_sim', 'outra entidade não lê');

reset role;
select ok(not exists (select 1 from public.auditoria where alvo_tabela = 'correcoes_sim' and (depois ? 'antes' or depois ? 'depois')),
  'o quadro com CPF e nome não vai para a trilha');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'correcoes_sim' and acao = 'correcoes_sim.insert'$$, 'o requerimento fica na trilha');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'correcoes_sim' and acao = 'correcoes_sim.update'$$, 'protocolo e resposta ficam na trilha');
-- Veio da importação como enviado: mesmo sem entrega, aceita requerimento.
select ok(app.lancamento_enviado(public.tst_id('0a'), 202604, true), 'ja_no_sim conta como enviado');
select ok(not app.lancamento_enviado(public.tst_id('0a'), 202604, false), 'abril sem entrega não conta');

select * from finish();
rollback;
