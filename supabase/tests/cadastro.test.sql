-- Cadastro de usuários pelo administrador (Etapa 2c). Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', p_aal)::text, true);
$$;
grant execute on function public.tst_id(text), public.tst_entrar(text, text) to authenticated;

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array['public.criar_usuario(uuid, text, text, public.papel, uuid)',
                  'public.definir_vinculo(uuid, public.papel, uuid)', 'public.redefinir_acesso(uuid)',
                  'public.ver_cpf(uuid)', 'public.usuarios_com_fator()']) f;

-- a1 administrador, a2 responsável, b1 de outra entidade; f1 e f2 ainda sem cadastro.
insert into auth.users (id, email)
select public.tst_id(p), p || '@exemplo.test' from unnest(array['a1', 'a2', 'b1', 'f1', 'f2']) p;
insert into auth.sessions (id, user_id)
select public.tst_id(p), public.tst_id(p) from unnest(array['a1', 'a2', 'b1']) p;
insert into public.municipios values ('997', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '997', 'P', 'Prefeitura Fictícia A', '00000000000434', 'AAA', 'ativa'),
  (public.tst_id('0b'), '997', 'C', 'Câmara Fictícia B', '00000000000515', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'),
  (public.tst_id('d3'), public.tst_id('0b'), 'Plenário');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a1'), public.tst_id('0a'), 'AAA-0001', 'Pessoa a1', false),
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('b1'), public.tst_id('0b'), 'BBB-0001', 'Pessoa b1', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a1'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('a2'), public.tst_id('d1'), 'responsavel_transporte');

set local role authenticated;

-- Quem não é administrador não cadastra nem mexe.
select public.tst_entrar('a2', 'aal1');
select throws_ok($$select public.criar_usuario(public.tst_id('f1'), 'Pessoa Nova', '11111111111', 'administrador', null)$$,
  '42501', null, 'responsável não cria usuário');
select throws_ok($$select public.redefinir_acesso(public.tst_id('a1'))$$, '42501', null, 'responsável não redefine acesso');
select throws_ok($$select public.ver_cpf(public.tst_id('a1'))$$, '42501', null, 'responsável não vê CPF');
select throws_ok($$select public.definir_vinculo(public.tst_id('a1'), 'fiscal_contrato', public.tst_id('d1'))$$,
  '42501', null, 'responsável não troca perfil');

-- Administrador sem segundo fator também não.
select public.tst_entrar('a1', 'aal1');
select throws_ok($$select public.criar_usuario(public.tst_id('f1'), 'Pessoa Nova', '11111111111', 'administrador', null)$$,
  '42501', null, 'sem segundo fator não cria');

select public.tst_entrar('a1', 'aal2');
select matches(public.criar_usuario(public.tst_id('f1'), 'Pessoa Nova', '11111111111', 'responsavel_transporte', public.tst_id('d1')),
  '^AAA-[0-9]{4}$', 'o banco sorteia o código com a sigla');
select results_eq($$select papel::text from public.vinculos where usuario_id = public.tst_id('f1') and ativo$$,
  array['responsavel_transporte'], 'cria o vínculo junto');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome)
  values (public.tst_id('f2'), public.tst_id('0a'), 'AAA-0001', 'Outra Pessoa');
select isnt((select codigo_acesso from public.usuarios where id = public.tst_id('f2')), 'AAA-0001',
  'código escolhido por quem chama é ignorado');
select throws_ok($$select public.criar_usuario(public.tst_id('a2'), 'xx', '11111111111', 'controle_interno', null)$$,
  '23505', null, 'não cadastra duas vezes');

select public.definir_vinculo(public.tst_id('a2'), 'controle_interno', null);
select results_eq($$select papel::text from public.vinculos where usuario_id = public.tst_id('a2') and ativo$$,
  array['controle_interno'], 'troca o perfil');
select public.definir_vinculo(public.tst_id('a2'), 'responsavel_transporte', public.tst_id('d1'));
select results_eq($$select papel::text from public.vinculos where usuario_id = public.tst_id('a2') and ativo$$,
  array['responsavel_transporte'], 'religa o perfil antigo');
select throws_ok($$select public.definir_vinculo(public.tst_id('a1'), 'gestor_geral', null)$$,
  '42501', null, 'ninguém troca o próprio perfil');

select is(public.ver_cpf(public.tst_id('f1')), '11111111111', 'administrador vê o CPF');
select throws_ok($$select public.ver_cpf(public.tst_id('b1'))$$, '42501', null, 'CPF de outra entidade não');
select throws_ok($$select public.redefinir_acesso(public.tst_id('b1'))$$, '42501', null, 'não redefine outra entidade');
select throws_ok($$select public.redefinir_acesso(public.tst_id('a1'))$$, '42501', null, 'não redefine a si mesmo');
select lives_ok($$select public.redefinir_acesso(public.tst_id('a2'))$$, 'redefine o acesso');

reset role;
select ok((select troca_senha_obrigatoria from public.usuarios where id = public.tst_id('a2')), 'exige troca de senha');
select is_empty($$select 1 from auth.sessions where user_id = public.tst_id('a2')$$, 'derruba as sessões');
select results_eq($$select acao from public.auditoria where usuario_id = public.tst_id('a1')
    and acao in ('cpf.consultado', 'acesso.redefinido') order by acao$$,
  array['acesso.redefinido', 'cpf.consultado'], 'consulta e redefinição ficam registradas');

select * from finish();
rollback;
