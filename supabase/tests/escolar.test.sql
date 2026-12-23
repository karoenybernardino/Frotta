-- Etapa 10b: transporte escolar. Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', 'aal2')::text, true);
$$;
create function public.tst_rota(p_nome text) returns uuid language sql as $$
  select public.salvar_rota_escolar(null, public.tst_id('d1'), p_nome, 'Escola Fictícia', 'manha', public.tst_id('c1'),
    public.tst_id('e1'), 40, 'pnate', array['Parada um', ' ', 'Parada dois'], true)
$$;
grant execute on function public.tst_id(text), public.tst_entrar(text), public.tst_rota(text) to authenticated;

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

set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.tst_rota('Rota um')$$, '42501', null, 'módulo desligado recusa');
reset role;
insert into public.confirmacoes_escolar (entidade_id, base_legal, aviso_publicado, ripd_assinado, encarregado_indicado, confirmado_por)
select e, true, true, true, true, public.tst_id('a1') from unnest(array[public.tst_id('0a'), public.tst_id('0b')]) e;
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo)
select e, 'escolar_pacientes', true, 'Teste' from unnest(array[public.tst_id('0a'), public.tst_id('0b')]) e;
set local role authenticated;

select lives_ok($$select public.tst_rota('Rota um')$$, 'cria a rota');
select is((select cardinality(paradas) from public.rotas_escolares), 2, 'parada em branco não conta');
select lives_ok($$select public.incluir_aluno((select id from public.rotas_escolares), 'Aluno Fictício', '1º ano', 'Parada um')$$, 'inclui');
select throws_ok($$select public.incluir_aluno((select id from public.rotas_escolares), 'Outro Fictício', '1º ano', 'Parada um')$$,
  'P0001', 'O veículo está lotado.', 'lotação no limite');
select is((select alunos from public.custos_rotas(date '2026-01-01', date '2026-01-31')), 1, 'custo conta os alunos');

select public.tst_entrar('a5');
select is((select count(*)::integer from public.rotas_escolares), 1, 'controle interno vê a rota');
select is_empty('select 1 from public.alunos_rota', 'mas não o nome da criança');
select lives_ok($$select * from public.custos_rotas(date '2026-01-01', date '2026-01-31')$$, 'e vê o custo');
select throws_ok($$select public.tst_rota('Rota dois')$$, '42501', null, 'sem escrever');

select public.tst_entrar('a3');
select is_empty('select 1 from public.rotas_escolares', 'responsável de outra unidade não vê');
select is_empty('select 1 from public.alunos_rota', 'nem os alunos');
select is_empty($$select 1 from public.custos_rotas(date '2026-01-01', date '2026-01-31')$$, 'nem o custo');

select public.tst_entrar('b2');
select is_empty('select 1 from public.rotas_escolares', 'outra entidade não lê rota');
select is_empty('select 1 from public.alunos_rota', 'nem aluno');

reset role;
create temp table tst_aluno as select id from public.alunos_rota;
grant select on tst_aluno to authenticated;
set local role authenticated;
select throws_ok($$select public.retirar_aluno((select id from tst_aluno))$$, '42501', null, 'outra entidade não retira');
select public.tst_entrar('a2');
select lives_ok($$select public.retirar_aluno((select id from tst_aluno))$$, 'retira');
reset role;
select is_empty('select 1 from public.alunos_rota', 'apagado de verdade');
select is_empty($$select 1 from public.auditoria where alvo_tabela = 'alunos_rota' and (depois ? 'nome' or antes ? 'nome')$$, 'a trilha não guarda o nome');

select * from finish();
rollback;
