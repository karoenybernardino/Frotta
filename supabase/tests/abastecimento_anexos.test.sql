-- Anexos e provas do abastecimento (Etapa 4b). Tudo fictício, ROLLBACK no fim.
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

select ok(has_table_privilege('authenticated', 'public.abastecimento_provas', 'select'), 'a visão tem GRANT explícito');
select ok(not has_table_privilege('anon', 'public.abastecimento_provas', 'select'), 'anon não lê a visão');

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','b2']) p;
insert into public.municipios values ('990', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '990', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '990', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('a4'), public.tst_id('0a'), 'AAA-0004', 'Pessoa a4', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome) values (public.tst_id('e0'), public.tst_id('0a'), 2025, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id)
  values (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e0'), '1001', 'Hospital', public.tst_id('d1'));
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome)
  values (public.tst_id('b1'), public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício');
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro)
  values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', '2025-01-02', 100);
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
  values (public.tst_id('d1'), public.tst_id('0a'), public.tst_id('c1'), public.tst_id('f1'), 2025, '2025-01-10', 100, '2', 202501);
-- Dois lançamentos: aa (vivo) e ab (cancelado). Pela dona do banco, que não passa pela função.
insert into public.abastecimentos (id, entidade_id, veiculo_id, destinacao_id, fornecedor_id, data, odometro, combustivel, unidade_medida,
  quantidade, preco_unitario, valor_total, tipo_pagamento, cpf_responsavel, nome_responsavel, referencia)
select public.tst_id(x.id), public.tst_id('0a'), public.tst_id('c1'), public.tst_id('d1'), public.tst_id('b1'), '2025-03-10', x.km,
  'D', '1', 40, 5, 200, '1', '52998224725', 'Servidor Fictício', 202503
from (values ('aa', 100), ('ab', 200)) x(id, km);
update public.abastecimentos set cancelado_em = now(), motivo_cancelamento = 'lançado por engano' where id = public.tst_id('ab');

create function public.tst_anexo(p_abast text, p_categoria text) returns void language sql as $$
  insert into public.anexos (entidade_id, dono_tipo, dono_id, categoria, nome_arquivo, tipo, tamanho, sha256, caminho)
  values (public.tst_id('0a'), 'abastecimento', public.tst_id(p_abast), p_categoria, p_categoria || '.png', 'image/png', 1000,
    repeat('a', 64), public.tst_id('0a') || '/' || p_abast || '-' || p_categoria)
$$;
grant execute on function public.tst_anexo(text, text) to authenticated;

set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.tst_anexo('aa', 'hodometro')$$, 'gestor anexa a foto do hodômetro');
select lives_ok($$select public.tst_anexo('aa', 'nota_fiscal')$$, 'e a nota fiscal');
select throws_ok($$select public.tst_anexo('ab', 'bomba')$$, '42501', null, 'lançamento cancelado não recebe anexo');
select results_eq($$select provas from public.abastecimento_provas where id = public.tst_id('aa')$$,
  $$select array['hodometro', 'nota_fiscal']$$, 'a visão junta as categorias');
select results_eq($$select provas from public.abastecimento_provas where id = public.tst_id('ab')$$,
  $$select '{}'::text[]$$, 'sem anexo, sem prova');

select public.tst_entrar('a3');
select throws_ok($$select public.tst_anexo('aa', 'bomba')$$, '42501', null, 'responsável da secretaria não anexa');
select isnt_empty('select 1 from public.anexos', 'mas vê os anexos do veículo da sua secretaria');
select results_eq($$select cardinality(provas) from public.abastecimento_provas where id = public.tst_id('aa')$$, array[2], 'e as provas');

select public.tst_entrar('a4');
select is_empty('select 1 from public.anexos', 'responsável de outra secretaria não vê os anexos');
select is_empty('select 1 from public.abastecimento_provas', 'nem as provas');

select public.tst_entrar('b2');
select is_empty('select 1 from public.anexos', 'outra entidade não vê os anexos');
select is_empty('select 1 from public.abastecimento_provas', 'nem as provas');
select throws_ok($$select public.tst_anexo('aa', 'bomba')$$, '42501', null, 'e não anexa');

select * from finish();
rollback;
