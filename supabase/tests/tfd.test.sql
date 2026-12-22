-- Etapa 10c: viagens TFD. Tudo fictício, ROLLBACK no fim.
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
create function public.tst_tfd(p_codigos text[], p_acomp integer, p_hora time default '08:00') returns uuid language sql as $$
  select public.agendar_tfd(public.tst_id('d1'), public.tst_id('c1'), current_date + 5, p_hora, 'Cidade Fictícia',
    'Hospital Fictício', p_codigos, p_acomp)
$$;
grant execute on function public.tst_tfd(text[], integer, time) to authenticated;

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
values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Van', 2020, 2020, 'D', 'Z', 'P', date '2026-01-02', 100, 4);
set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.tst_tfd(array['A1'], 0)$$, '42501', null, 'módulo desligado recusa');
reset role;
insert into public.confirmacoes_escolar (entidade_id, base_legal, aviso_publicado, ripd_assinado, encarregado_indicado, confirmado_por)
select e, true, true, true, true, public.tst_id('a1') from unnest(array[public.tst_id('0a'), public.tst_id('0b')]) e;
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo)
select e, 'escolar_pacientes', true, 'Teste' from unnest(array[public.tst_id('0a'), public.tst_id('0b')]) e;
set local role authenticated;

select throws_ok($$select public.tst_tfd(array['A1', 'A2'], 2)$$, 'P0001',
  'Passageiros demais: o veículo tem 4 lugares e um é do motorista.', 'um lugar é do motorista');
select throws_ok($$select public.tst_tfd(array['52998224725'], 0)$$, '23514', null, 'CPF não cabe no código');
select lives_ok($$select public.tst_tfd(array['a1', 'A1 ', 'A2'], 1)$$, 'agenda no limite');
select is((select pacientes from public.viagens_tfd), 2, 'código repetido conta uma vez');
select throws_ok($$select public.tst_tfd(array['A3'], 0)$$, 'P0001', 'Este veículo já tem viagem nesta data e hora.', 'sem choque');

select public.tst_entrar('a5');
select is((select count(*)::integer from public.viagens_tfd), 1, 'controle interno vê a viagem');
select is_empty('select 1 from public.tfd_pacientes', 'mas não os pacientes');
select throws_ok($$select public.tst_tfd(array['A3'], 0, '14:00')$$, '42501', null, 'sem escrever');

select public.tst_entrar('a3');
select is_empty('select 1 from public.viagens_tfd', 'responsável de outra unidade não vê');
select is_empty('select 1 from public.tfd_pacientes', 'nem os pacientes');

reset role;
create temp table tst_viagem as select id from public.viagens_tfd;
grant select on tst_viagem to authenticated;
set local role authenticated;
select public.tst_entrar('b2');
select is_empty('select 1 from public.viagens_tfd', 'outra entidade não lê');
select is_empty('select 1 from public.tfd_pacientes', 'nem os pacientes');
select throws_ok($$select public.cancelar_tfd((select id from tst_viagem))$$, '42501', null, 'outra entidade não cancela');
select public.tst_entrar('a2');
select lives_ok($$select public.cancelar_tfd((select id from tst_viagem))$$, 'cancela');
reset role;
select is_empty('select 1 from public.tfd_pacientes', 'códigos apagados');
select is_empty($$select 1 from public.auditoria where alvo_tabela = 'tfd_pacientes' and depois ? 'codigo'$$, 'a trilha não guarda o código');

select * from finish();
rollback;
