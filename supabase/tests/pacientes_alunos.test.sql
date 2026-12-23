-- Jurídico B: pedido de paciente sem nomes, guarda de alunos e códigos, trava do módulo. Tudo fictício, ROLLBACK no fim.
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

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a5','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a5','b2']) p;
insert into public.municipios values ('994', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '994', 'P', 'Prefeitura Fictícia A', '00000000001400', 'EEA', 'ativa'),
  (public.tst_id('0b'), '994', 'C', 'Câmara Fictícia B', '00000000001591', 'EEB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Educação'),
  (public.tst_id('d2'), public.tst_id('0a'), 'Saúde');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'EEA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'EEA-0003', 'Pessoa a3', false),
  (public.tst_id('a5'), public.tst_id('0a'), 'EEA-0005', 'Pessoa a5', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'EEB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a5'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, lugares)
values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Ônibus', 2020, 2020, 'D', 'Z', 'P', date '2026-01-02', 100, 1);
insert into public.condutores (id, entidade_id, unidade_id, nome, matricula, vinculo, cpf, rg, cnh_numero, cnh_categoria,
  primeira_habilitacao, cnh_validade, cursos) values
  (public.tst_id('e1'), public.tst_id('0a'), public.tst_id('d1'), 'Condutor Fictício', '123', 'efetivo', '52998224725', '1234567',
   '00000000001', 'D', date '2010-01-01', current_date + 365, array['escolar']);

-- e3 equipe implantação, e4 equipe suporte.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['e3','e4']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['e3','e4']) p;
insert into public.equipe (usuario_id, codigo_acesso, nome, papel, troca_senha_obrigatoria) values
  (public.tst_id('e3'), 'FRT-0093', 'Equipe Implantação', 'implantacao', false),
  (public.tst_id('e4'), 'FRT-0094', 'Equipe Suporte', 'suporte', false);

-- 1. Trava do módulo.
select throws_ok($$insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values (public.tst_id('0a'), 'escolar_pacientes', true, 'Teste')$$,
  'P0001', null, 'sem as confirmações o módulo não liga');
set local role authenticated;
select public.tst_entrar('e4');
select throws_ok($$insert into public.confirmacoes_escolar (entidade_id, base_legal, aviso_publicado, ripd_assinado, encarregado_indicado)
  values (public.tst_id('0a'), true, true, true, true)$$, '42501', null, 'suporte não confirma');
select public.tst_entrar('a2');
select throws_ok($$insert into public.confirmacoes_escolar (entidade_id, base_legal, aviso_publicado, ripd_assinado, encarregado_indicado)
  values (public.tst_id('0a'), true, true, true, true)$$, '42501', null, 'a própria entidade não confirma');
select public.tst_entrar('e3');
select throws_ok($$insert into public.confirmacoes_escolar (entidade_id, base_legal, aviso_publicado, ripd_assinado, encarregado_indicado)
  values (public.tst_id('0a'), true, true, false, true)$$, '23514', null, 'faltando um item, não registra');
select lives_ok($$insert into public.confirmacoes_escolar (entidade_id, base_legal, aviso_publicado, ripd_assinado, encarregado_indicado)
  values (public.tst_id('0a'), true, true, true, true)$$, 'implantação confirma os quatro');
select is((select confirmado_por from public.confirmacoes_escolar), public.tst_id('e3'), 'fica quem confirmou');
select lives_ok($$select public.definir_modulos(public.tst_id('0a'), array['escolar_pacientes']::public.modulo[], 'contrato')$$, 'agora liga');
select public.tst_entrar('b2');
select is_empty('select 1 from public.confirmacoes_escolar', 'outra entidade não lê');

-- 2. Pedido de veículo para paciente.
reset role; -- criar função de apoio exige o dono do esquema
create temp table tst_dia as select current_date + 7 as d;
grant select on tst_dia to authenticated;
create function public.tst_pedido(p_nomes text, p_paciente boolean) returns uuid language sql as $$
  select public.enviar_solicitacao(public.tst_id('d1'), 'Consulta', (select d from tst_dia), '08:00', (select d from tst_dia), '12:00', 'Garagem central',
    'Hospital regional e volta', 100, 'Consulta agendada no hospital regional.', false, 2, p_nomes, 'ambulancia', 'Recepção', '', true, false, p_paciente)
$$;
grant execute on function public.tst_pedido(text, boolean) to authenticated;
set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.tst_pedido('Pessoa Fictícia', true)$$, 'P0001',
  'Viagem de paciente não leva nomes. Informe só a quantidade de pessoas.', 'paciente com nome é recusado');
select lives_ok($$select public.tst_pedido('', true)$$, 'paciente sem nome passa');
select is((select nomes from public.solicitacoes where paciente), null, 'e nada é guardado');
select throws_ok($$select public.tst_pedido('', false)$$, 'P0001', null, 'outras viagens seguem exigindo nomes');
reset role;
select throws_ok($$update public.solicitacoes set nomes = 'Pessoa Fictícia' where paciente$$, '23514', null, 'o banco não aceita nome nem por fora');

-- 3. Guarda. Alunos: entidade A com o ano encerrado; entidade B sem data.
select ok(not has_function_privilege('authenticated', 'public.descartar_dados_sensiveis()', 'execute'), 'só o serviço apaga');
insert into public.rotas_escolares (id, entidade_id, unidade_id, nome, escola, turno, veiculo_id, condutor_id, km_dia, fonte, paradas)
values (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('d1'), 'Rota um', 'Escola Fictícia', 'manha', public.tst_id('c1'),
  public.tst_id('e1'), 40, 'pnate', array['Parada um', 'Parada dois']);
insert into public.alunos_rota (entidade_id, rota_id, nome, serie, parada, criado_em)
values (public.tst_id('0a'), public.tst_id('f1'), 'Aluno Antigo', '1º ano', 'Parada um', now() - interval '30 days');
select public.descartar_dados_sensiveis();
select is((select count(*)::integer from public.alunos_rota), 1, 'sem data definida, não apaga');

set local role authenticated;
select public.tst_entrar('a3');
select throws_ok($$select public.definir_fim_ano_letivo(current_date + 30)$$, '42501', null, 'só o gestor define a data');
select public.tst_entrar('a2');
select throws_ok($$select public.definir_fim_ano_letivo(current_date - 2)$$, 'P0001', null, 'data passada recusa');
select lives_ok($$select public.definir_fim_ano_letivo(current_date + 30)$$, 'define');
select public.tst_entrar('b2');
select is_empty('select 1 from public.anos_letivos', 'outra entidade não lê a data');
reset role;
update public.anos_letivos set fim = current_date - 2;

-- Pacientes: um mês entregue e outro não.
insert into public.viagens_tfd (id, entidade_id, unidade_id, veiculo_id, data, hora, destino, unidade_saude, pacientes, acompanhantes) values
  (public.tst_id('f2'), public.tst_id('0a'), public.tst_id('d2'), public.tst_id('c1'), date '2026-03-10', '08:00', 'Cidade', 'Hospital Fictício', 1, 0),
  (public.tst_id('f3'), public.tst_id('0a'), public.tst_id('d2'), public.tst_id('c1'), date '2026-04-10', '08:00', 'Cidade', 'Hospital Fictício', 1, 0);
insert into public.tfd_pacientes (entidade_id, viagem_id, codigo) values
  (public.tst_id('0a'), public.tst_id('f2'), 'A1'), (public.tst_id('0a'), public.tst_id('f3'), 'A2');
insert into public.fechamentos (entidade_id, referencia, situacao, resumo, recebedor_nome, entrega_data, entregue_em)
values (public.tst_id('0a'), 202603, 'entregue', '[{}]', 'Contador Fictício', date '2026-04-05', now());

select public.descartar_dados_sensiveis();
select is_empty('select 1 from public.alunos_rota', 'ano encerrado: nomes apagados');
select results_eq('select codigo from public.tfd_pacientes', array['A2'], 'só saem os códigos do mês entregue');
select is((select sum(pacientes)::integer from public.viagens_tfd), 2, 'viagem e quantidades ficam');
select is((select count(*)::integer from public.limpezas_dados where ok), 4, 'cada execução fica registrada, sem nome nem código');

set local role authenticated;
select public.tst_entrar('a2');
select is_empty('select 1 from public.limpezas_dados', 'entidade não vê as execuções');
reset role;

select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta')
from unnest(array['anos_letivos', 'limpezas_dados']) t;
select * from finish();
rollback;
