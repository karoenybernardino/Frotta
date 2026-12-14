-- Área da equipe e autorização de suporte (Etapa 2d). Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text, p_aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', p_aal)::text, true);
$$;
create function public.tst_cliente(p_admin text, p_cnpj text, p_municipio text) returns jsonb
language sql as $$
  select public.criar_cliente(public.tst_id(p_admin), jsonb_build_object(
    'municipio_codigo', p_municipio, 'municipio_nome', 'Município Fictício', 'tipo', 'P',
    'nome', 'Prefeitura Fictícia Nova', 'cnpj', p_cnpj, 'sigla', 'NOV', 'numero', '1/2026',
    'processo', 'Dispensa 1/2026', 'inicio', '2026-01-01', 'fim', '2026-12-31', 'valor_mensal', '100.00',
    'gestor', 'Gestor Fictício', 'fiscal', 'Fiscal Fictício', 'endereco', 'Rua Fictícia, 1',
    'telefone', '8800000000', 'habitantes', 1000, 'modulos', jsonb_build_array('combustivel'),
    'admin_nome', 'Primeiro Administrador'));
$$;
grant execute on function public.tst_id(text), public.tst_entrar(text, text),
  public.tst_cliente(text, text, text) to authenticated;

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array['public.autorizar_suporte(text, int)', 'public.encerrar_suporte(uuid)',
  'public.registrar_acesso_suporte(uuid)', 'public.criar_cliente(uuid, jsonb)',
  'public.criar_admin_cliente(uuid, uuid, text)', 'public.definir_modulos(uuid, public.modulo[], text)',
  'public.mudar_situacao_entidade(uuid, public.situacao_entidade, text)',
  'public.administradores_do_cliente(uuid)', 'public.redefinir_admin_cliente(uuid, text, boolean)',
  'public.redefinir_acesso_equipe(uuid)', 'public.criar_primeiro_admin_equipe(uuid, text)']) f;
select ok(not has_function_privilege('authenticated', 'public.criar_primeiro_admin_equipe(uuid, text)', 'execute'),
  'primeiro administrador da equipe só pelo servidor');

-- e1 administrador, e2 implantação, e3 suporte, e4 financeiro; a1 admin e a2 responsável da entidade A.
insert into auth.users (id, email)
select public.tst_id(p), p || '@exemplo.test'
from unnest(array['e1', 'e2', 'e3', 'e4', 'e5', 'a1', 'a2', 'f1', 'f2', 'f3']) p;
insert into auth.sessions (id, user_id)
select public.tst_id(p), public.tst_id(p) from unnest(array['e1', 'e2', 'e3', 'e4', 'a1', 'a2']) p;

-- Primeiro administrador da equipe: uma vez só.
delete from public.equipe;
select matches(public.criar_primeiro_admin_equipe(public.tst_id('e1'), 'Equipe Um'), '^FRT-[0-9]{4}$',
  'cria o primeiro administrador da equipe');
select throws_ok($$select public.criar_primeiro_admin_equipe(public.tst_id('e5'), 'Outro')$$,
  '42501', null, 'o segundo não entra por esse caminho');
update public.equipe set troca_senha_obrigatoria = false where usuario_id = public.tst_id('e1');

set local role authenticated;
select public.tst_entrar('e1');
select lives_ok($$insert into public.equipe (usuario_id, codigo_acesso, nome, papel) values
  (public.tst_id('e2'), 'FRT-0000', 'Equipe Dois', 'implantacao'),
  (public.tst_id('e3'), 'FRT-0000', 'Equipe Três', 'suporte'),
  (public.tst_id('e4'), 'FRT-0000', 'Equipe Quatro', 'financeiro')$$, 'administrador da equipe inclui pessoas');
select throws_ok($$update public.equipe set ativo = false where usuario_id = public.tst_id('e1')$$,
  '42501', null, 'ninguém altera o próprio acesso');
reset role;
update public.equipe set troca_senha_obrigatoria = false;
set local role authenticated;

select public.tst_entrar('e2');
select is_empty($$update public.equipe set ve_clientes = true returning usuario_id$$,
  'implantação não dá acesso aos dados de clientes');
select throws_ok($$insert into public.equipe (usuario_id, codigo_acesso, nome, papel)
  values (public.tst_id('e5'), 'FRT-0000', 'xx', 'administrador')$$, '42501', null, 'implantação não gerencia a equipe');
select is_empty($$update public.equipe set ativo = false returning usuario_id$$, 'implantação não bloqueia a equipe');

-- Cadastro de cliente.
select public.tst_entrar('e3');
select throws_ok($$select public.tst_cliente('f1', '00000000000191', '901')$$, '42501', null, 'suporte não cadastra cliente');
select public.tst_entrar('e4');
select throws_ok($$select public.tst_cliente('f1', '00000000000191', '901')$$, '42501', null, 'financeiro não cadastra cliente');
select public.tst_entrar('e2');
select lives_ok($$select public.tst_cliente('f1', '00000000000191', '901')$$, 'implantação cadastra cliente');

reset role;
create temp table cliente as select id from public.entidades where cnpj = '00000000000191';
grant select on cliente to authenticated;
select results_eq($$select codigo_acesso ~ '^NOV-[0-9]{4}$' from public.usuarios where id = public.tst_id('f1')$$,
  array[true], 'primeiro administrador com código da sigla');
select results_eq($$select modulo::text from public.entidade_modulos where entidade_id = (select id from cliente) and ativo$$,
  array['combustivel'], 'liga os módulos contratados');
select is_empty($$select 1 from public.auditoria where alvo_tabela = 'entidade_contratos'
  and (depois ? 'gestor' or depois ? 'fiscal' or depois ? 'telefone')$$, 'auditoria do contrato sem nome nem telefone');

set local role authenticated;
select public.tst_entrar('e2');
select throws_ok($$select public.criar_admin_cliente((select id from cliente), public.tst_id('f2'), 'Outro')$$,
  '42501', null, 'com administrador ativo, a equipe não cria outro');

-- Módulos e situação.
select lives_ok($$select public.definir_modulos((select id from cliente), array['manutencao']::public.modulo[], 'aditivo')$$,
  'implantação troca os módulos');
select results_eq($$select modulo::text from public.entidade_modulos where entidade_id = (select id from cliente) and ativo$$,
  array['manutencao'], 'desliga um e liga outro');
select public.tst_entrar('e3');
select throws_ok($$select public.definir_modulos((select id from cliente), '{}', 'xx x')$$, '42501', null, 'suporte não mexe em módulos');
select public.tst_entrar('e2');
select throws_ok($$update public.entidades set situacao = 'ativa'$$, '42501', null, 'situação não muda direto');
select lives_ok($$select public.mudar_situacao_entidade((select id from cliente), 'ativa', 'implantação concluída')$$,
  'implantação ativa o cliente');
select throws_ok($$select public.mudar_situacao_entidade((select id from cliente), 'suspensa', 'teste')$$,
  '42501', null, 'implantação não suspende');

-- ---------------------------------------------------------------------------
-- Sem autorização, a equipe não lê dado de cliente
-- ---------------------------------------------------------------------------
select public.tst_entrar('e3');
select throws_ok($$select public.administradores_do_cliente((select id from cliente))$$,
  '42501', null, 'sem ser marcado, não vê os administradores');
select public.tst_entrar('e2');
select throws_ok($$select public.redefinir_admin_cliente(public.tst_id('f1'), 'senha esquecida')$$,
  '42501', null, 'sem ser marcado, não redefine administrador');
select public.tst_entrar('e1');
select lives_ok($$update public.equipe set ve_clientes = true
  where usuario_id in (public.tst_id('e2'), public.tst_id('e3'))$$, 'administrador escolhe quem vê');
select public.tst_entrar('e3');
select is_empty('select 1 from public.usuarios', 'sem autorização não lê usuários');
select is_empty('select 1 from public.vinculos', 'sem autorização não lê perfis');
select results_eq($$select nome from public.administradores_do_cliente((select id from cliente))$$,
  array['Primeiro Administrador'], 'vê só o contato do administrador');
select throws_ok($$select public.registrar_acesso_suporte((select id from cliente))$$,
  '42501', null, 'não registra consulta sem autorização');
select public.tst_entrar('e4');
select throws_ok($$select public.administradores_do_cliente((select id from cliente))$$,
  '42501', null, 'financeiro não vê os administradores');

-- O administrador do cliente entra, acrescenta um responsável e autoriza.
reset role;
update public.usuarios set troca_senha_obrigatoria = false where id = public.tst_id('f1');
insert into auth.sessions (id, user_id) values (public.tst_id('f1'), public.tst_id('f1'));
insert into public.unidades (id, entidade_id, nome) select public.tst_id('d9'), id, 'Saúde' from cliente;
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
select public.tst_id('a2'), id, 'NOV-9999', 'Responsável', false from cliente;
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel)
select id, public.tst_id('a2'), public.tst_id('d9'), 'responsavel_transporte' from cliente;
set local role authenticated;

select public.tst_entrar('a2', 'aal1');
select throws_ok($$select public.autorizar_suporte('motivo', 1)$$, '42501', null, 'só o administrador autoriza');
select public.tst_entrar('e1');
select throws_ok($$select public.autorizar_suporte('motivo', 1)$$, '42501', null, 'a equipe não se autoriza');
select throws_ok($$insert into public.autorizacoes_suporte (entidade_id, motivo, expira_em)
  values ((select id from cliente), 'xxx', now() + interval '1 hour')$$, '42501', null, 'não se grava direto');

select public.tst_entrar('f1');
select throws_ok($$select public.autorizar_suporte('motivo', 48)$$, '22023', null, 'prazo fora da lista');
select lives_ok($$select public.autorizar_suporte('Erro no fechamento', 1)$$, 'administrador autoriza por 1 hora');
select throws_ok($$update public.autorizacoes_suporte set expira_em = now() + interval '30 days'$$,
  '42501', null, 'o prazo não se estica');

select public.tst_entrar('e3');
select results_eq('select count(*)::int from public.usuarios', array[2], 'com autorização lê os usuários');
select results_eq('select nome from public.unidades', array['Saúde'], 'com autorização lê as unidades');
select isnt_empty('select 1 from public.auditoria where entidade_id = (select id from cliente)', 'com autorização lê a trilha');
select throws_ok('select cpf from public.usuarios', '42501', null, 'CPF continua fechado');
select is_empty($$update public.usuarios set nome = 'alterado' returning id$$, 'autorização não deixa escrever');
select lives_ok($$select public.registrar_acesso_suporte((select id from cliente))$$, 'registra a consulta');
select public.tst_entrar('e3', 'aal1');
select is_empty('select 1 from public.usuarios', 'sem segundo fator não lê');
select public.tst_entrar('e4');
select is_empty('select 1 from public.usuarios', 'financeiro não usa a autorização');

-- Vencida.
reset role;
update public.autorizacoes_suporte set criado_em = now() - interval '2 hours', expira_em = now() - interval '1 hour';
set local role authenticated;
select public.tst_entrar('e3');
select is_empty('select 1 from public.usuarios', 'vencida, deixa de ler');

-- Encerrada pelo cliente.
select public.tst_entrar('f1');
select public.autorizar_suporte('Outra ajuda', 4);
select public.tst_entrar('e3');
select isnt_empty('select 1 from public.usuarios', 'nova autorização vale');
select public.tst_entrar('f1');
select lives_ok($$select public.encerrar_suporte((select id from public.autorizacoes_suporte
  where expira_em > now() and encerrada_em is null))$$, 'cliente encerra');
select public.tst_entrar('e3');
select is_empty('select 1 from public.usuarios', 'encerrada, deixa de ler');

-- Registros da equipe (E09): só o que a equipe fez.
select isnt_empty($$select 1 from public.auditoria where acao = 'entidade.situacao'$$, 'equipe lê os próprios registros');
select is_empty($$select 1 from public.auditoria where usuario_id = public.tst_id('f1')$$, 'não lê o que o cliente fez');

-- Novo acesso do administrador do cliente.
select throws_ok($$select public.redefinir_admin_cliente(public.tst_id('f1'), 'senha esquecida')$$, '42501', null, 'suporte não redefine');
select public.tst_entrar('e2');
select throws_ok($$select public.redefinir_admin_cliente(public.tst_id('f1'), 'senha esquecida', true)$$,
  '42501', null, 'implantação não apaga segundo fator');
select throws_ok($$select public.redefinir_admin_cliente(public.tst_id('a2'), 'senha esquecida')$$,
  '42501', null, 'só redefine administrador');
select throws_ok($$select public.redefinir_admin_cliente(public.tst_id('f1'), '  ')$$,
  '22023', null, 'sem motivo não gera senha');
select throws_ok($$select public.redefinir_admin_cliente(public.tst_id('f1'), null)$$,
  '22023', null, 'motivo nulo não passa');
select lives_ok($$select public.redefinir_admin_cliente(public.tst_id('f1'), 'senha esquecida')$$, 'redefine o administrador');
reset role;
select ok((select troca_senha_obrigatoria from public.usuarios where id = public.tst_id('f1')), 'exige troca de senha');
select is_empty($$select 1 from auth.sessions where user_id = public.tst_id('f1')$$, 'derruba as sessões');

-- Equipe: novo acesso e bloqueio.
set local role authenticated;
-- Desmarcado, o suporte perde a leitura mesmo com autorização válida.
reset role;
update public.usuarios set troca_senha_obrigatoria = false where id = public.tst_id('f1');
insert into auth.sessions (id, user_id) values (public.tst_id('f1'), public.tst_id('f1'));
set local role authenticated;
select public.tst_entrar('f1');
select isnt_empty($$select 1 from public.auditoria
  where acao = 'acesso.redefinido' and depois ->> 'motivo' = 'senha esquecida'$$, 'o cliente lê o motivo');
select public.autorizar_suporte('Mais uma ajuda', 1);
select public.tst_entrar('e3');
select isnt_empty('select 1 from public.usuarios', 'marcado, lê');
select public.tst_entrar('e1');
update public.equipe set ve_clientes = false where usuario_id = public.tst_id('e3');
select public.tst_entrar('e3');
select is_empty('select 1 from public.usuarios', 'desmarcado, deixa de ler');
select public.tst_entrar('e1');
select throws_ok($$select public.redefinir_acesso_equipe(public.tst_id('e1'))$$, '42501', null, 'não redefine a si mesmo');
select lives_ok($$update public.equipe set ativo = false where usuario_id = public.tst_id('e3')$$, 'bloqueia pessoa da equipe');
select public.tst_entrar('e3');
select is_empty('select 1 from public.entidades', 'bloqueado perde o acesso na hora');

select * from finish();
rollback;
