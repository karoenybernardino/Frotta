-- Órgãos, fornecedores, contratos e regras (Etapa 3a). Tudo fictício, ROLLBACK no fim.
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

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array['public.importar_estrutura(int, jsonb)', 'public.registrar_aditivo(uuid, text, date, text)']) f;

-- a1 administrador, a2 gestor geral, a3 responsável, b1 administrador e b2 gestor de outra entidade.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a1','a2','a3','b1','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a1','a2','a3','b1','b2']) p;
insert into public.municipios values ('995', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '995', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '995', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Secretaria Fictícia');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a1'), public.tst_id('0a'), 'AAA-0001', 'Pessoa a1', false),
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('b1'), public.tst_id('0b'), 'BBB-0001', 'Pessoa b1', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a1'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0b'), public.tst_id('b1'), null, 'administrador'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');

set local role authenticated;

-- Estrutura orçamentária: só o administrador.
select public.tst_entrar('a1');
select is(public.importar_estrutura(2026,
  '[{"codigo":"10","nome":"Secretaria de Saúde Fictícia","unidades":[{"codigo":"1001","nome":"Hospital Fictício","tipo_adm":"D"},{"codigo":"1002","nome":"Atenção Básica","tipo_adm":"D"}]}]'), 2, 'importa duas unidades');
select is(public.importar_estrutura(2026,
  '[{"codigo":"10","nome":"Secretaria de Saúde Fictícia","unidades":[{"codigo":"1001","nome":"Outro nome","tipo_adm":"D"}]}]'), 0, 'não repete');
select results_eq($$select count(*)::int from public.unidades where nome = 'Secretaria de Saúde Fictícia'$$, array[1], 'cria a secretaria do órgão uma vez');
select throws_ok($$insert into public.fornecedores (entidade_id, tipo, tipo_doc, documento, nome)
  values (public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício')$$, '42501', null, 'administrador não cadastra fornecedor');

select public.tst_entrar('a2');
select throws_ok($$select public.importar_estrutura(2026, '[]')$$, '42501', null, 'gestor não importa a estrutura');
select lives_ok($$insert into public.fornecedores (entidade_id, tipo, tipo_doc, documento, nome)
  values (public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício')$$, 'gestor cadastra fornecedor');
-- O app não escolhe id; o teste fixa o dele como dono do banco.
reset role;
update public.fornecedores set id = public.tst_id('f1') where documento = '00000000000191';
set local role authenticated;
select throws_ok($$insert into public.fornecedores (entidade_id, tipo, tipo_doc, documento, nome)
  values (public.tst_id('0a'), 'posto', '2', '00000000000191', 'Documento errado')$$, '23514', null, 'CPF tem 11 números');
select lives_ok($$insert into public.contratos (entidade_id, fornecedor_id, numero, inicio, fim, precos)
  values (public.tst_id('0a'), public.tst_id('f1'), '014/2026', '2026-03-01', '2027-02-28', '{"D":"6.120"}')$$, 'contrato');
reset role;
update public.contratos set id = public.tst_id('c1') where numero = '014/2026';
set local role authenticated;
select throws_ok($$update public.contratos set fim = '2030-01-01' where id = public.tst_id('c1')$$, '42501', null, 'vigência não muda direto');
select throws_ok($$select public.registrar_aditivo(public.tst_id('c1'), '01/2026', '2027-02-28', 'Justificativa fictícia longa')$$,
  '23514', null, 'aditivo precisa de data depois da atual');
select lives_ok($$select public.registrar_aditivo(public.tst_id('c1'), '01/2026', '2027-06-30', 'Justificativa fictícia longa')$$, 'aditivo');
select results_eq($$select fim from public.contratos where id = public.tst_id('c1')$$, array['2027-06-30'::date], 'vigência nova');
select lives_ok($$insert into public.regras_alerta (entidade_id, limites) values (public.tst_id('0a'), '{"cnh_meses":"2"}')$$, 'gestor grava regras');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'fornecedores'$$, 'gestor lê a trilha da frota');
select is_empty($$select 1 from public.auditoria where alvo_tabela = 'vinculos'$$, 'gestor não lê o resto da trilha');
select is_empty($$select 1 from public.auditoria where depois ? 'documento' or depois ? 'nome' and alvo_tabela = 'fornecedores'$$,
  'documento e nome do fornecedor não entram na trilha');

-- Responsável: lê a estrutura, não lê fornecedor.
select public.tst_entrar('a3');
select isnt_empty('select 1 from public.orgaos', 'responsável lê os órgãos');
select is_empty('select 1 from public.fornecedores', 'responsável não lê fornecedor');

-- Outra entidade não vê nem usa nada.
select public.tst_entrar('b2');
select is_empty('select 1 from public.orgaos', 'outra entidade não vê órgãos');
select is_empty('select 1 from public.unidades_orcamentarias', 'nem unidades orçamentárias');
select is_empty('select 1 from public.fornecedores', 'nem fornecedores');
select is_empty('select 1 from public.contratos', 'nem contratos');
select is_empty('select 1 from public.aditivos', 'nem aditivos');
select is_empty('select 1 from public.regras_alerta', 'nem regras');
select throws_ok($$select public.registrar_aditivo(public.tst_id('c1'), '02/2026', '2028-01-01', 'Justificativa fictícia longa')$$,
  '42501', null, 'não adita contrato alheio');
select throws_ok($$insert into public.contratos (entidade_id, fornecedor_id, numero, inicio, fim)
  values (public.tst_id('0b'), public.tst_id('f1'), 'x', '2026-01-01', '2026-02-01')$$, '23503', null, 'contrato não aponta para fornecedor alheio');

select * from finish();
rollback;
