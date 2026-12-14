-- Importação tudo ou nada (Etapa 3e). Tudo fictício, ROLLBACK no fim.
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

select ok(not has_function_privilege('anon', 'public.importar_frota(jsonb)', 'execute'), 'anon não importa');

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3']) p;
insert into public.municipios values ('991', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao)
values (public.tst_id('0a'), '991', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Saúde');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome)
values (public.tst_id('e1'), public.tst_id('0a'), 2026, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome)
values (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e1'), '1001', 'Hospital Fictício');

-- Uma linha de máquina locada, com destinação e contrato.
create function public.tst_item(p_linha int, p_modelo text, p_ja boolean, p_cpf text default '11111111111') returns jsonb language sql as $$
  select jsonb_build_object('linha', p_linha,
    'veiculo', jsonb_build_object('renavam', null, 'placa', null, 'chassi', '', 'marca', 'Marca', 'modelo', p_modelo, 'cor', '',
      'ano_fabricacao', 2024, 'ano_modelo', 2024, 'combustivel', 'D', 'tipo_veiculo', 'Z', 'tipo_doc_proprietario', '1',
      'doc_proprietario', '', 'nome_proprietario', '', 'cidade_emplacamento', '', 'uf_emplacamento', '', 'vinculacao', 'L',
      'tombo', '', 'medidor', 'km', 'odometro', 10, 'data_entrada', '2026-01-02', 'ja_no_sim', p_ja),
    'destinacao', jsonb_build_object('uo_id', public.tst_id('f1'), 'data', '2026-01-03', 'finalidade', '2'),
    'locacao', jsonb_build_object('numero', '021/2026', 'data_contrato', '2026-01-02', 'cpf_gestor', p_cpf,
      'tipo_doc_locador', '1', 'doc_locador', '00000000000191', 'nome_locador', 'Locadora Fictícia',
      'forma_cobranca', '2', 'custo_unitario', '9800.00'),
    'cessao', null)
$$;
grant execute on function public.tst_item(int, text, boolean, text) to authenticated;

set local role authenticated;
select public.tst_entrar('a3');
select throws_ok($$select public.importar_frota(jsonb_build_array(public.tst_item(2, 'A', false)))$$, '42501', null, 'responsável não importa');

select public.tst_entrar('a2');
select throws_ok($$select public.importar_frota(jsonb_build_array(public.tst_item(2, 'A', false), public.tst_item(3, 'B', false, '1')))$$,
  'P0001', 'Linha 3: o banco recusou os dados desta linha.', 'linha ruim recusa tudo');
select is_empty('select 1 from public.veiculos', 'e nada fica');

select is(public.importar_frota(jsonb_build_array(public.tst_item(2, 'A', false), public.tst_item(3, 'B', true))), 2, 'importa duas');
select results_eq($$select count(*)::int from public.destinacoes$$, array[2], 'com destinação');
select results_eq($$select count(*)::int from public.destinacoes where ja_no_sim$$, array[1], 'o que já foi ao TCE fica marcado');
select results_eq($$select count(*)::int from public.locacoes where ja_no_sim$$, array[1], 'contrato também');

select * from finish();
rollback;
