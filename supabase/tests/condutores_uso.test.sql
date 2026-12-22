-- Condutores e uso dos veículos (Etapa 8a). Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', 'aal2')::text, true);
$$;
-- Segunda-feira da semana que vem e o sábado seguinte: datas futuras em qualquer dia.
create function public.tst_seg() returns date language sql stable as
  $$ select app.hoje() + (8 - extract(isodow from app.hoje())::integer) $$;
grant execute on function public.tst_id(text), public.tst_entrar(text), public.tst_seg() to authenticated;

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array[
  'public.salvar_condutor(uuid, uuid, text, text, text, text, text, text, text, date, date, text[], uuid, boolean)',
  'public.ver_documentos_condutor(uuid)', 'public.condutores_disponiveis()',
  'public.registrar_transferencia(uuid, uuid, uuid, date, text, date, text, uuid, integer, text, text[], text, text)',
  'public.enviar_solicitacao(uuid, text, date, time, date, time, text, text, integer, text, boolean, integer, text, text, text, text, boolean, boolean, boolean)',
  'public.aprovar_solicitacao(uuid, uuid, uuid)', 'public.reservar_veiculo(uuid, uuid, date, time, time, integer, text, text)',
  'public.registrar_saida(uuid, uuid, integer)', 'public.dar_visto_viagem(uuid)']) f;
select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta')
from unnest(array['transferencias', 'solicitacoes', 'agendamentos', 'viagens']) t;
select table_privs_are('public', t, 'anon', array[]::text[], t || ': anon sem privilégio')
from unnest(array['condutores', 'transferencias', 'solicitacoes', 'agendamentos', 'viagens']) t;
select ok(not has_column_privilege('authenticated', 'public.condutores', c, 'select'), 'condutores: ' || c || ' fora da leitura direta')
from unnest(array['cpf', 'rg', 'cnh_numero']) c;
select ok(has_column_privilege('authenticated', 'public.condutores', 'cpf_meio', 'select'), 'condutores: meio do CPF lido');
select ok(not has_table_privilege('authenticated', 'public.condutores', 'insert'), 'condutores: sem escrita direta');

-- a0 gestor; a1 responsável da Saúde; a2 responsável de Obras; a3 solicitante da Saúde; a4 guarda da Saúde;
-- a5 login do motorista; a6 controle interno; b1 gestor da entidade B.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test'
  from unnest(array['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'b1']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p)
  from unnest(array['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'b1']) p;
insert into public.municipios values ('991', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '991', 'P', 'Prefeitura Fictícia A', '00000000000868', 'AAA', 'ativa'),
  (public.tst_id('0b'), '991', 'C', 'Câmara Fictícia B', '00000000000949', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras'),
  (public.tst_id('d3'), public.tst_id('0b'), 'Plenário');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
select public.tst_id(p), public.tst_id(e), c, 'Pessoa ' || p, false
from (values ('a0', '0a', 'AAA-0010'), ('a1', '0a', 'AAA-0011'), ('a2', '0a', 'AAA-0012'), ('a3', '0a', 'AAA-0013'),
             ('a4', '0a', 'AAA-0014'), ('a5', '0a', 'AAA-0015'), ('a6', '0a', 'AAA-0016'), ('b1', '0b', 'BBB-0010')) t(p, e, c);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a0'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a1'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a2'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'solicitante'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d1'), 'guarda'),
  (public.tst_id('0a'), public.tst_id('a5'), public.tst_id('d1'), 'motorista'),
  (public.tst_id('0a'), public.tst_id('a6'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b1'), null, 'gestor_geral');

insert into public.orgaos (id, entidade_id, exercicio, codigo, nome) values
  (public.tst_id('e0'), public.tst_id('0a'), extract(year from app.hoje())::integer, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id) values
  (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e0'), '1001', 'Hospital', public.tst_id('d1'));
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro)
select public.tst_id(x), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', make_date(2024, 1, 2), 100
from unnest(array['c1', 'c2']) x;
insert into public.destinacoes (entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
select public.tst_id('0a'), public.tst_id(v), public.tst_id('f1'),
  extract(year from app.hoje())::integer, make_date(extract(year from app.hoje())::integer, 1, 1), 100, '2',
  extract(year from app.hoje())::integer * 100 + 1
from unnest(array['c1', 'c2']) v;

create function public.tst_condutor(p_matricula text, p_cpf text, p_validade date, p_usuario uuid default null, p_unidade text default 'd1')
returns uuid language sql as $$
  select public.salvar_condutor(null, public.tst_id(p_unidade), 'Condutor ' || p_matricula, p_matricula, 'efetivo', p_cpf, '2003001',
    '12345678901', 'D', date '2004-03-15', p_validade, array['escolar'], p_usuario, true)
$$;
create function public.tst_pedido(p_data date, p_saida time, p_volta time, p_fora boolean default false, p_unidade text default 'd1')
returns uuid language sql as $$
  select public.enviar_solicitacao(public.tst_id(p_unidade), 'Transporte de pacientes', p_data, p_saida, p_data, p_volta,
    'Garagem central', 'Hospital regional e volta', 120, 'Consulta agendada no hospital regional para dois pacientes.',
    p_fora, 3, 'Paciente Fictício Um, Paciente Fictício Dois', 'van', 'Recepção, 88 0000-0000', '', true, false)
$$;
create function public.tst_termo(p_recebedor text) returns uuid language sql as $$
  select public.registrar_transferencia(public.tst_id('c1'), public.tst_id('d1'), public.tst_id('d2'), app.hoje(), 'definitiva', null,
    'Portaria 112/2026', public.tst_id(p_recebedor), 180, 'meio', array['crlv', 'estepe'], 'Sem avarias', 'Obras precisa de apoio no inverno.')
$$;
grant execute on function public.tst_condutor(text, text, date, uuid, text), public.tst_pedido(date, time, time, boolean, text),
  public.tst_termo(text) to authenticated;

-- As tabelas temporárias guardam os ids; quem cria é a dona do banco (as funções rodam igual, pela sessão fictícia).
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Condutores
-- ---------------------------------------------------------------------------

select public.tst_entrar('a1');
select throws_ok($$select public.tst_condutor('101', '52998224725', app.hoje() + 400)$$, '42501', null, 'só o gestor cadastra condutor');

select public.tst_entrar('a0');
reset role;
create temp table k as select
  public.tst_condutor('101', '52998224725', app.hoje() + 400) as k1,                          -- em dia
  public.tst_condutor('102', '11144477735', app.hoje() - 1) as k2,                            -- CNH vencida
  public.tst_condutor('103', '39053344705', app.hoje() + 400, public.tst_id('a5')) as k3,     -- login do motorista
  public.tst_condutor('104', '12345678909', app.hoje() + 400, public.tst_id('a1')) as k4,     -- o responsável também dirige
  public.tst_condutor('105', '98765432100', app.hoje() + 400, null, 'd2') as k5;              -- de Obras
grant select on k to authenticated;
set local role authenticated;
select throws_ok($$select public.tst_condutor('106', '12345678900', app.hoje() + 400)$$, 'P0001', 'O CPF não é válido. Confira os números.', 'CPF inválido recusa');
select throws_ok($$select public.tst_condutor('107', '52998224725', app.hoje() + 400)$$, 'P0001', null, 'CPF repetido recusa');
select throws_ok($$select public.tst_condutor('108', '71428793860', app.hoje() + 400, public.tst_id('a4'))$$, 'P0001',
  'Este login é de guarda da garagem. Quem guarda os veículos não pode ser condutor.', 'guarda não vira condutor');
select throws_ok($$insert into public.condutores (entidade_id, unidade_id, nome, matricula, vinculo, cpf, rg, cnh_numero, cnh_categoria,
  primeira_habilitacao, cnh_validade) values (public.tst_id('0a'), public.tst_id('d1'), 'X Y Z', '999', 'efetivo', '52998224725',
  '1', '12345678901', 'B', '2004-01-01', '2030-01-01')$$, '42501', null, 'sem escrita direta em condutores');
select throws_ok($$select cpf from public.condutores$$, '42501', null, 'CPF não sai pela leitura direta');
select is((select cpf_meio from public.condutores where id = (select k1 from k)), '982247', 'meio do CPF para a máscara');

select is((select cpf from public.ver_documentos_condutor((select k1 from k))), '52998224725', 'gestor vê o CPF completo');
select is((select count(*)::integer from public.auditoria where acao = 'cpf.consultado' and alvo_id = (select k1 from k)::text), 1,
  'a consulta fica na trilha');
select ok(not exists (select 1 from public.auditoria where alvo_tabela = 'condutores' and (depois ? 'cpf' or depois ? 'nome')),
  'CPF e nome fora da trilha');

select public.tst_entrar('a1');
select is((select count(*)::integer from public.condutores), 4, 'responsável da Saúde vê só os condutores da Saúde');
select public.tst_entrar('a4');
select throws_ok($$select * from public.ver_documentos_condutor((select k1 from k))$$, '42501', null, 'guarda não vê documentos');
select public.tst_entrar('a3');
select is((select count(*)::integer from public.condutores), 0, 'solicitante não lê a tabela de condutores');
select is((select count(*)::integer from public.condutores_disponiveis()), 5, 'mas escolhe o motorista pela lista enxuta');
select public.tst_entrar('b1');
select is((select count(*)::integer from public.condutores), 0, 'outra entidade não vê condutores');
select is((select count(*)::integer from public.condutores_disponiveis()), 0, 'nem pela lista enxuta');

-- ---------------------------------------------------------------------------
-- Solicitação, autorização especial e aprovação
-- ---------------------------------------------------------------------------

select public.tst_entrar('a3');
select throws_ok($$select public.tst_pedido(app.hoje() - 1, '08:00', '12:00')$$, 'P0001', 'A data de saída não pode ser de ontem ou antes.', 'pedido no passado recusa');
select throws_ok($$select public.tst_pedido(public.tst_seg(), '12:00', '08:00')$$, 'P0001', 'A volta precisa ser depois da saída.', 'volta antes da saída recusa');
select throws_ok($$select public.tst_pedido(public.tst_seg(), '08:00', '12:00', false, 'd2')$$, '42501', null, 'pedido só da própria secretaria');
reset role;
create temp table p as select
  public.tst_pedido(public.tst_seg(), '08:00', '12:00') as normal,
  public.tst_pedido(public.tst_seg() + 5, '08:00', '12:00') as sabado,
  public.tst_pedido(public.tst_seg() + 1, '05:30', '12:00', true) as cedo_fora;
grant select on p to authenticated;
set local role authenticated;
select is((select situacao from public.solicitacoes where id = (select normal from p)), 'aguardando', 'dia útil no expediente: aguardando');
select is((select especial from public.solicitacoes where id = (select sabado from p)), array['fim_de_semana'], 'sábado pede autorização');
select is((select especial from public.solicitacoes where id = (select cedo_fora from p)), array['fora_municipio', 'fora_expediente'],
  'fora do município e antes das 7h');
select is((select situacao from public.solicitacoes where id = (select sabado from p)), 'em_autorizacao', 'vai para autorização especial');
select is((select numero from public.solicitacoes where id = (select cedo_fora from p)), 3, 'número sequencial do pedido');
select throws_ok($$select public.aprovar_solicitacao((select normal from p), public.tst_id('c1'), (select k1 from k))$$, '42501', null,
  'solicitante não aprova');

select public.tst_entrar('a2');
select throws_ok($$select public.recusar_solicitacao((select normal from p), 'Sem veículo disponível.')$$, '42501', null,
  'responsável de outra secretaria não decide');
select is((select count(*)::integer from public.solicitacoes), 0, 'nem lê o pedido');

select public.tst_entrar('a1');
select throws_ok($$select public.decidir_autorizacao((select sabado from p), true, 'curto')$$, 'P0001', null, 'justificativa curta recusa');
select lives_ok($$select public.decidir_autorizacao((select sabado from p), true, 'Atendimento de saúde não espera a segunda.')$$,
  'responsável autoriza o sábado');
select is((select situacao from public.solicitacoes where id = (select sabado from p)), 'aguardando', 'autorizado volta para a análise');
select throws_ok($$select public.aprovar_solicitacao((select cedo_fora from p), public.tst_id('c1'), (select k1 from k))$$, 'P0001',
  'Só se aprova pedido que está aguardando análise.', 'sem autorização especial não aprova');
select throws_ok($$select public.aprovar_solicitacao((select normal from p), public.tst_id('c1'), (select k2 from k))$$, 'P0001',
  'A CNH deste motorista está vencida nesse dia. Escolha outro motorista.', 'CNH vencida não é escalada');
select lives_ok($$select public.aprovar_solicitacao((select normal from p), public.tst_id('c1'), (select k1 from k))$$, 'aprovação');
select is((select situacao from public.solicitacoes where id = (select normal from p)), 'aprovada', 'pedido aprovado');
select is((select count(*)::integer from public.agendamentos where solicitacao_id = (select normal from p) and situacao = 'ativa'), 1,
  'a aprovação cria a reserva');

-- O próprio pedido do responsável precisa de outra pessoa.
reset role;
create temp table meu as select public.tst_pedido(public.tst_seg() + 2, '08:00', '12:00') as id;
grant select on meu to authenticated;
set local role authenticated;
select throws_ok($$select public.recusar_solicitacao((select id from meu), 'Pedido feito por engano.')$$, 'P0001',
  'Ninguém decide o próprio pedido. Outro responsável precisa decidir.', 'ninguém decide o próprio pedido');

-- ---------------------------------------------------------------------------
-- Reserva: choque de horário do veículo e do motorista
-- ---------------------------------------------------------------------------
select throws_ok($$select public.reservar_veiculo(public.tst_id('c1'), (select k3 from k), public.tst_seg(), '11:00', '13:00', 2, 'Centro', 'Entrega de material')$$,
  'P0001', null, 'veículo já reservado no horário');
select throws_ok($$select public.reservar_veiculo(public.tst_id('c2'), (select k1 from k), public.tst_seg(), '11:00', '13:00', 2, 'Centro', 'Entrega de material')$$,
  'P0001', 'Este motorista já está em outro veículo nesse horário. Uma pessoa não pode estar em dois veículos ao mesmo tempo.',
  'motorista não fica em dois veículos');
select lives_ok($$select public.reservar_veiculo(public.tst_id('c1'), (select k3 from k), public.tst_seg(), '12:00', '14:00', 2, 'Centro', 'Entrega de material')$$,
  'reserva colada na outra passa');
select public.tst_entrar('a3');
select throws_ok($$select public.trocar_motorista((select id from public.agendamentos where origem = 'reserva'), (select k5 from k))$$,
  '42501', null, 'solicitante não troca o motorista');
select is((select count(*)::integer from public.agendamentos), 2, 'a agenda é da entidade toda');
select throws_ok($$select public.cancelar_agendamento((select id from public.agendamentos where origem = 'solicitacao'), 'Mudou a agenda do hospital.')$$,
  '42501', null, 'reserva de outra pessoa não se cancela');
select lives_ok($$select public.cancelar_solicitacao((select normal from p), 'O hospital remarcou a consulta.')$$, 'quem pediu cancela');
select is((select situacao from public.agendamentos where solicitacao_id = (select normal from p)), 'cancelada', 'a reserva cai junto');

-- ---------------------------------------------------------------------------
-- Garagem e visto
-- ---------------------------------------------------------------------------
select public.tst_entrar('a4');
select throws_ok($$select public.registrar_saida(public.tst_id('c1'), (select k3 from k), 99)$$, 'P0001',
  'O hodômetro não pode ser menor que o último (100 km).', 'hodômetro menor recusa');
select throws_ok($$select public.registrar_saida(public.tst_id('c1'), (select k2 from k), 120)$$, 'P0001',
  'A CNH deste motorista está vencida. Ele não pode levar o veículo.', 'CNH vencida não sai');
reset role;
create temp table v as select public.registrar_saida(public.tst_id('c1'), (select k3 from k), 120) as v1;
grant select on v to authenticated;
set local role authenticated;
select throws_ok($$select public.registrar_saida(public.tst_id('c1'), (select k1 from k), 130)$$, 'P0001',
  'Este veículo já está fora. Registre a entrada antes.', 'duas viagens abertas recusa');
select throws_ok($$select public.registrar_saida(public.tst_id('c2'), (select k3 from k), 130)$$, 'P0001',
  'Este motorista está com outro veículo. Registre a entrada dele antes.', 'motorista com dois veículos recusa');
select throws_ok($$select public.registrar_entrada((select v1 from v), 110, false)$$, 'P0001',
  'O hodômetro não pode ser menor que o da saída (120 km).', 'entrada menor que a saída recusa');
select lives_ok($$select public.registrar_entrada((select v1 from v), 180, true)$$, 'entrada com pernoite');
select throws_ok($$select public.registrar_saida(public.tst_id('c1'), (select k3 from k), 150)$$, 'P0001',
  'O hodômetro não pode ser menor que o último (180 km).', 'a próxima saída parte da última entrada');

select public.tst_entrar('a1');
select throws_ok($$select public.registrar_saida(public.tst_id('c2'), (select k4 from k), 100)$$, 'P0001',
  'Quem guarda os veículos não registra a própria saída. Peça a outra pessoa.', 'ninguém registra a própria saída');
select public.tst_entrar('a4');
select public.registrar_saida(public.tst_id('c2'), (select k4 from k), 100);
select public.registrar_entrada(id, 140, false) from public.viagens where condutor_id = (select k4 from k);
select throws_ok($$select public.dar_visto_viagem((select id from public.viagens where condutor_id = (select k3 from k)))$$, '42501', null, 'guarda não dá visto');

select public.tst_entrar('a1');
select throws_ok($$select public.dar_visto_viagem((select id from public.viagens where condutor_id = (select k4 from k)))$$, 'P0001',
  'O motorista não dá visto na própria viagem.', 'motorista não dá visto em si mesmo');
select lives_ok($$select public.dar_visto_viagem((select id from public.viagens where condutor_id = (select k3 from k)))$$,
  'responsável dá o visto');
select throws_ok($$select public.dar_visto_viagem((select id from public.viagens where condutor_id = (select k3 from k)))$$, 'P0001',
  'Esta viagem já tem visto.', 'visto só uma vez');

select public.tst_entrar('a5');
select is((select count(*)::integer from public.viagens), 1, 'o motorista vê a própria viagem');

-- ---------------------------------------------------------------------------
-- Termo de transferência
-- ---------------------------------------------------------------------------
select public.tst_entrar('a1');
select throws_ok($$select public.tst_termo('a2')$$, '42501', null, 'só o gestor registra transferência');
select public.tst_entrar('a0');
select throws_ok($$select public.tst_termo('a0')$$, 'P0001', 'Quem recebe precisa ser outra pessoa: o termo tem dois lados.', 'termo tem dois lados');
reset role;
create temp table t as select public.tst_termo('a2') as t1;
grant select on t to authenticated;
set local role authenticated;
select is((select numero from public.transferencias where id = (select t1 from t)), 1, 'primeiro termo do ano');
select throws_ok($$select public.confirmar_transferencia((select t1 from t))$$, '42501', null, 'só quem recebe confirma');
select public.tst_entrar('a2');
select lives_ok($$select public.confirmar_transferencia((select t1 from t))$$, 'quem recebe confirma');
select is((select situacao from public.transferencias where id = (select t1 from t)), 'concluida', 'termo concluído');
select public.tst_entrar('a0');
select throws_ok($$select public.cancelar_transferencia((select t1 from t), 'Registrado no veículo errado.')$$, 'P0001',
  'Só se cancela termo que ainda aguarda o recebimento.', 'termo concluído não se cancela');

-- ---------------------------------------------------------------------------
-- Isolamento
-- ---------------------------------------------------------------------------
select public.tst_entrar('b1');
select is((select count(*)::integer from public.transferencias) + (select count(*)::integer from public.solicitacoes)
  + (select count(*)::integer from public.agendamentos) + (select count(*)::integer from public.viagens), 0,
  'outra entidade não vê nada da operação');
select throws_ok($$select public.registrar_saida(public.tst_id('c2'), (select k3 from k), 200)$$, '42501', null,
  'outra entidade não tira veículo');

reset role;
select * from finish();
rollback;
