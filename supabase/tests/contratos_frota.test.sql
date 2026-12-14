-- Locação, cessão e leituras (Etapa 3c). Tudo fictício, ROLLBACK no fim.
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

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','b2']) p;
insert into public.municipios values ('993', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '993', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '993', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
-- Máquinas sem RENAVAM bastam para as travas: l1 locada, c1 cedida, p1 própria.
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada)
select public.tst_id(x.id), public.tst_id('0a'), 'Marca', 'Modelo', 2025, 2025, 'D', 'Z', x.v, '2026-01-02'
from (values ('e1', 'L'), ('e2', 'C'), ('e3', 'P')) x(id, v);

create function public.tst_locacao(p_entidade text, p_veiculo text, p_numero text) returns void language sql as $$
  insert into public.locacoes (entidade_id, veiculo_id, cpf_gestor, numero, data_contrato, tipo_doc_locador, doc_locador,
    nome_locador, forma_cobranca, custo_unitario, franquia_km)
  values (public.tst_id(p_entidade), public.tst_id(p_veiculo), '11111111111', p_numero, '2026-01-02', '1', '00000000000191',
    'Locadora Fictícia', '2', 9800, 2500);
$$;
create function public.tst_cessao(p_veiculo text) returns void language sql as $$
  insert into public.cessoes (entidade_id, veiculo_id, numero, data_termo, quem_cedeu, inicio, fim_previsto,
    cpf_cessionario, nome_cessionario, objeto)
  values (public.tst_id('0a'), public.tst_id(p_veiculo), '014/2026', '2026-01-02', 'Órgão Fictício', '2026-01-02',
    '2027-01-02', '11111111111', 'Pessoa Fictícia', 'Cessão fictícia');
$$;
grant execute on function public.tst_locacao(text, text, text), public.tst_cessao(text) to authenticated;

set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.tst_locacao('0a', 'e1', '021/2026')$$, 'locação de veículo locado');
select throws_ok($$select public.tst_locacao('0a', 'e1', '021/2026')$$, '23505', null, 'número não repete no veículo');
select throws_ok($$select public.tst_locacao('0a', 'e3', '022/2026')$$, '23514', null, 'veículo próprio não tem locação');
select lives_ok($$select public.tst_cessao('e2')$$, 'termo de veículo cedido');
select throws_ok($$select public.tst_cessao('e1')$$, '23514', null, 'veículo locado não tem termo de cessão');

select lives_ok($$insert into public.leituras (entidade_id, veiculo_id, data, odometro)
  values (public.tst_id('0a'), public.tst_id('e1'), '2026-02-10', 100), (public.tst_id('0a'), public.tst_id('e1'), '2026-03-10', 300)$$, 'leituras');
select throws_ok($$insert into public.leituras (entidade_id, veiculo_id, data, odometro)
  values (public.tst_id('0a'), public.tst_id('e1'), '2026-03-20', 299)$$, '23514', null, 'leitura menor que a anterior');
select throws_ok($$insert into public.leituras (entidade_id, veiculo_id, data, odometro)
  values (public.tst_id('0a'), public.tst_id('e1'), '2026-02-20', 301)$$, '23514', null, 'leitura maior que a posterior');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'locacoes'$$, 'locação na trilha');
select is_empty($$select 1 from public.auditoria where depois ? 'cpf_gestor' or depois ? 'nome_cessionario'$$, 'sem dado pessoal na trilha');

select public.tst_entrar('b2');
select is_empty('select 1 from public.locacoes', 'outra entidade não vê locação');
select is_empty('select 1 from public.cessoes', 'nem cessão');
select throws_ok($$select public.tst_locacao('0b', 'e1', 'x')$$, '23503', null, 'não loca veículo alheio');

select * from finish();
rollback;
