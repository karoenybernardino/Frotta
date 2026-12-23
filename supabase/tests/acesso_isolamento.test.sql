-- Isolamento, segundo fator, módulo desligado e auditoria imutável (Etapa 2a).
-- Tudo fictício e dentro da transação (ROLLBACK no fim).
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- ---------------------------------------------------------------------------
-- Toda tabela de public tem de estar nesta lista, e sem privilégio para anon.
-- ---------------------------------------------------------------------------
create temp view tabelas_testadas as
  select unnest(array['municipios', 'entidades', 'unidades', 'usuarios', 'vinculos',
                      'equipe', 'entidade_modulos', 'auditoria', 'tentativas_login',
                      'entidade_contratos', 'autorizacoes_suporte',
                      -- 2e: isolamento em documentos.test.sql
                      'entidade_dados', 'entidade_timbrado', 'anexos', 'protocolos', 'documentos',
                      -- 3a: isolamento em frota_apoio.test.sql
                      'orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos', 'regras_alerta',
                      -- 3b: isolamento em veiculos.test.sql
                      'veiculos', 'leituras', 'destinacoes', 'baixas',
                      -- 3c: isolamento em contratos_frota.test.sql
                      'locacoes', 'cessoes',
                      -- 4a: isolamento em abastecimento.test.sql
                      'abastecimentos',
                      -- 4c: isolamento em importacao_cartao.test.sql
                      'mapeamentos_cartao',
                      -- 5a: isolamento em manutencao.test.sql
                      'ordens_servico', 'os_veiculos',
                      -- 6a: isolamento em fechamento.test.sql
                      'fechamentos', 'pacotes_sim',
                      -- 6b: isolamento em correcao_enviado.test.sql
                      'correcoes_sim',
                      -- 6c: isolamento em inicio_alertas.test.sql
                      'alertas_tratados',
                      -- 8a: isolamento em condutores_uso.test.sql
                      'condutores', 'transferencias', 'solicitacoes', 'agendamentos', 'viagens',
                      -- 8f: isolamento em caixa_assinatura.test.sql
                      'pedidos', 'pedido_movimentos', 'assinaturas',

                      -- 8b: isolamento em requisicao_posto_oficina.test.sql
                      'acessos_fornecedor', 'entidade_regras', 'requisicoes', 'cotas', 'notas_posto', 'pedidos_servico', 'cotacoes_servico',
                      -- 8c: isolamento em app_motorista.test.sql
                      'ocorrencias',
                      -- 8e: isolamento em treinamento.test.sql
                      'licoes_concluidas', 'certificados_treinamento',
                      -- 8d: isolamento em preventivo_pneus_tanques.test.sql
                      'planos_preventivos', 'pneus', 'substituicoes', 'tanques', 'movimentos_tanque',
                      -- 8g: isolamento em equipe_suporte.test.sql
                      'chamados', 'chamado_mensagens', 'pedidos_acesso', 'comunicados', 'comunicado_leituras', 'faturas',
                      -- 8h: isolamento em presenca_no_posto.test.sql
                      'presencas_posto',
                      -- 8h: isolamento em frota_ao_vivo.test.sql
                      'posicoes',
                      -- 9a: isolamento em gestao.test.sql
                      'portal_decisoes', 'decisoes_destino', 'resumos_sim', 'multas', 'vencimentos', 'sinistros', 'sinistro_orcamentos', 'despesas', 'pecas', 'movimentos_peca', 'processos_baixa', 'precos_anp', 'pedidos_lai', 'pedidos_titular', 'chaves_api',
                      -- 10b: isolamento em escolar.test.sql
                      'rotas_escolares', 'alunos_rota',
                      -- 10c: isolamento em tfd.test.sql
                      'viagens_tfd', 'tfd_pacientes',
                      -- jurídico A: só a equipe lê; isolamento em frota_ao_vivo.test.sql
                      'limpezas_posicoes',
                      -- jurídico B: isolamento em pacientes_alunos.test.sql
                      'anos_letivos', 'limpezas_dados', 'confirmacoes_escolar',
                      -- jurídico C: isolamento em privacidade.test.sql
                      'encarregados', 'ciencias',
                      -- jurídico D: isolamento em ajustes_juridicos.test.sql
                      'entidade_publico', 'revisoes_score', 'recursos_lai',
                      -- estrada: isolamento em estrada_excluir.test.sql
                      'abastecimentos_estrada']) as nome;
select is_empty(
  $$select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname not in (select nome from tabelas_testadas)$$,
  'toda tabela de public está no teste de isolamento');
select table_privs_are('public', nome, 'anon', array[]::text[], 'anon sem privilégio em ' || nome)
from tabelas_testadas;

-- ---------------------------------------------------------------------------
-- Dados fictícios. Usuários: a1 admin, a2 responsável (Saúde), a3 controle,
-- a4 senha provisória, a5 bloqueado; b1 entidade B; c1 entidade suspensa;
-- e1 equipe implantação, e2 equipe suporte.
-- ---------------------------------------------------------------------------
create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', p_aal)::text, true);
$$;
grant execute on function public.tst_id(text), public.tst_entrar(text, text) to authenticated;

insert into auth.users (id, email)
select public.tst_id(p), p || '@exemplo.test'
from unnest(array['a1', 'a2', 'a3', 'a4', 'a5', 'b1', 'c1', 'e1', 'e2']) p;
insert into auth.sessions (id, user_id)
select public.tst_id(p), public.tst_id(p)
from unnest(array['a1', 'a2', 'a3', 'a4', 'a5', 'b1', 'c1', 'e1', 'e2']) p;

insert into public.municipios values ('999', 'Município Fictício'), ('998', 'Outro Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '999', 'P', 'Prefeitura Fictícia A', '00000000000191', 'AAA', 'ativa'),
  (public.tst_id('0b'), '999', 'C', 'Câmara Fictícia B', '00000000000272', 'BBB', 'ativa'),
  (public.tst_id('0c'), '998', 'P', 'Prefeitura Fictícia C', '00000000000353', 'CCC', 'suspensa');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'),
  (public.tst_id('d2'), public.tst_id('0a'), 'Obras'),
  (public.tst_id('d3'), public.tst_id('0b'), 'Plenário');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, ativo, troca_senha_obrigatoria)
select public.tst_id(p), public.tst_id(e), c, 'Pessoa ' || p, ativo, troca
from (values
  ('a1', '0a', 'AAA-0001', true, false), ('a2', '0a', 'AAA-0002', true, false),
  ('a3', '0a', 'AAA-0003', true, false), ('a4', '0a', 'AAA-0004', true, true),
  ('a5', '0a', 'AAA-0005', false, false), ('b1', '0b', 'BBB-0001', true, false),
  ('c1', '0c', 'CCC-0001', true, false)
) as t(p, e, c, ativo, troca);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a1'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('a2'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a3'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b1'), public.tst_id('d3'), 'responsavel_transporte');
insert into public.equipe (usuario_id, codigo_acesso, nome, papel, troca_senha_obrigatoria) values
  (public.tst_id('e1'), 'FRT-0001', 'Equipe Implantação', 'implantacao', false),
  (public.tst_id('e2'), 'FRT-0002', 'Equipe Suporte', 'suporte', false);
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values
  (public.tst_id('0a'), 'combustivel', true, 'contrato'),
  (public.tst_id('0b'), 'manutencao', true, 'contrato');

select throws_ok($$insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel)
  values (public.tst_id('0a'), public.tst_id('a2'), public.tst_id('d3'), 'fiscal_contrato')$$,
  '23503', null, 'vínculo não aponta para unidade de outra entidade');
select throws_ok($$insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel)
  values (public.tst_id('0a'), public.tst_id('a2'), null, 'responsavel_transporte')$$,
  '23514', null, 'papel de unidade exige unidade');

-- Modelo de tabela de lançamento de módulo opcional.
create table public.exemplo_lancamento (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  unidade_id uuid not null,
  modulo public.modulo not null,
  descricao text not null
);
alter table public.exemplo_lancamento enable row level security;
grant select, insert on public.exemplo_lancamento to authenticated;
create policy exemplo_le on public.exemplo_lancamento for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and unidade_id in (select app.unidades_permitidas()));
create policy exemplo_inclui on public.exemplo_lancamento for insert to authenticated
  with check (entidade_id = (select app.entidade_atual())
              and unidade_id in (select app.unidades_permitidas())
              and app.modulo_ativo(modulo));
insert into public.exemplo_lancamento (entidade_id, unidade_id, modulo, descricao) values
  (public.tst_id('0a'), public.tst_id('d2'), 'combustivel', 'A Obras'),
  (public.tst_id('0b'), public.tst_id('d3'), 'manutencao', 'B Plenário');

-- ---------------------------------------------------------------------------
-- a2: responsável do transporte da Saúde, sem segundo fator
-- ---------------------------------------------------------------------------
set local role authenticated;
select public.tst_entrar('a2', 'aal1');

select results_eq('select nome from public.entidades', array['Prefeitura Fictícia A'], 'a2 vê só a própria entidade');
select results_eq('select nome from public.unidades order by nome', array['Obras', 'Saúde'], 'a2 vê os nomes das unidades da entidade');
select results_eq('select nome from public.usuarios', array['Pessoa a2'], 'a2 vê só o próprio cadastro');
select results_eq('select count(*)::int from public.vinculos', array[1], 'a2 vê só o próprio vínculo');
select is_empty('select 1 from public.auditoria', 'a2 não lê a auditoria');
select is_empty('select 1 from public.equipe', 'a2 não vê a equipe');
select lives_ok($$insert into public.exemplo_lancamento (entidade_id, unidade_id, modulo, descricao)
  values (public.tst_id('0a'), public.tst_id('d1'), 'combustivel', 'A Saúde')$$, 'a2 lança na própria unidade');
select results_eq('select descricao from public.exemplo_lancamento', array['A Saúde'], 'a2 lê só a própria unidade');
select throws_ok($$insert into public.exemplo_lancamento (entidade_id, unidade_id, modulo, descricao)
  values (public.tst_id('0a'), public.tst_id('d1'), 'manutencao', 'x')$$,
  '42501', null, 'módulo não contratado recusa lançamento, mesmo ativo em outra entidade');
select throws_ok($$insert into public.exemplo_lancamento (entidade_id, unidade_id, modulo, descricao)
  values (public.tst_id('0a'), public.tst_id('d2'), 'combustivel', 'x')$$,
  '42501', null, 'a2 não lança em outra unidade');
select throws_ok($$insert into public.exemplo_lancamento (entidade_id, unidade_id, modulo, descricao)
  values (public.tst_id('0b'), public.tst_id('d3'), 'combustivel', 'x')$$,
  '42501', null, 'a2 não lança em outra entidade');
select throws_ok($$insert into public.unidades (entidade_id, nome) values (public.tst_id('0a'), 'xx')$$,
  '42501', null, 'a2 não cria unidade');

-- ---------------------------------------------------------------------------
-- a1: administrador
-- ---------------------------------------------------------------------------
select public.tst_entrar('a1', 'aal1');
select is_empty('select 1 from public.unidades', 'administrador sem segundo fator não vê a entidade');
select results_eq('select nome from public.usuarios', array['Pessoa a1'], 'sem segundo fator vê só o próprio cadastro');
select results_eq('select count(*)::int from public.vinculos', array[1], 'sem segundo fator vê só o próprio vínculo');

select public.tst_entrar('a1', 'aal2');
select results_eq('select count(*)::int from public.usuarios', array[5], 'administrador vê só os usuários da entidade');
select lives_ok($$insert into public.unidades (entidade_id, nome) values (public.tst_id('0a'), 'Educação')$$,
  'administrador cria unidade');
select throws_ok($$insert into public.unidades (entidade_id, nome) values (public.tst_id('0b'), 'xx')$$,
  '42501', null, 'administrador não cria unidade em outra entidade');
select lives_ok($$insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel)
  values (public.tst_id('0a'), public.tst_id('a2'), public.tst_id('d2'), 'responsavel_transporte')$$,
  'administrador vincula usuário a unidade');
select throws_ok($$insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel)
  values (public.tst_id('0a'), public.tst_id('a1'), null, 'gestor_geral')$$,
  '42501', null, 'administrador não dá papel a si mesmo');
select throws_ok($$update public.usuarios set ativo = false where id = public.tst_id('a1')$$,
  '42501', null, 'administrador não altera o próprio acesso');
select throws_ok($$update public.usuarios set troca_senha_obrigatoria = false where id = public.tst_id('a4')$$,
  '42501', null, 'troca de senha obrigatória só o servidor altera');
select throws_ok($$insert into public.usuarios (id, entidade_id, codigo_acesso, nome)
  values (public.tst_id('e2'), public.tst_id('0a'), 'AAA-0009', 'xx')$$,
  '42501', null, 'administrador não cadastra pessoa da equipe');
select throws_ok('select cpf from public.usuarios', '42501', null, 'CPF não é lido direto');
select throws_ok('delete from public.vinculos', '42501', null, 'vínculo não se apaga');
select is_empty($$update public.entidade_modulos set ativo = false returning modulo$$,
  'administrador não altera módulo');
select ok((select count(*) > 0 from public.auditoria), 'administrador lê a auditoria');
select is_empty($$select 1 from public.auditoria where entidade_id is distinct from public.tst_id('0a')$$,
  'administrador lê só a auditoria da própria entidade');
select is_empty($$select 1 from public.auditoria
  where alvo_tabela = 'usuarios' and (depois ? 'nome' or depois ? 'cpf')$$, 'auditoria de usuário sem nome nem CPF');

-- ---------------------------------------------------------------------------
-- a3: controle interno lê tudo e não edita
-- ---------------------------------------------------------------------------
select public.tst_entrar('a3', 'aal2');
select results_eq('select count(*)::int from public.usuarios', array[5], 'controle interno vê os usuários');
select throws_ok($$insert into public.unidades (entidade_id, nome) values (public.tst_id('0a'), 'xx')$$,
  '42501', null, 'controle interno não cria unidade');
select is_empty($$update public.usuarios set nome = 'alterado' returning id$$, 'controle interno não altera usuário');

-- ---------------------------------------------------------------------------
-- Acesso cortado: senha provisória, bloqueado, entidade suspensa, sem sessão
-- ---------------------------------------------------------------------------
select public.tst_entrar('a4', 'aal2');
select is_empty('select 1 from public.unidades', 'senha provisória não vê a entidade');
select public.tst_entrar('a5', 'aal2');
select is_empty('select 1 from public.entidades', 'usuário bloqueado não vê nada');
select public.tst_entrar('c1', 'aal2');
select is_empty('select 1 from public.entidades', 'entidade suspensa não entra');
select public.tst_entrar('b1', 'aal1');
select results_eq('select descricao from public.exemplo_lancamento', array['B Plenário'], 'B lê só o que é de B');
reset role;
delete from auth.sessions where id = public.tst_id('b1');
set local role authenticated;
select is_empty('select 1 from public.exemplo_lancamento', 'sessão encerrada corta o acesso na hora');

-- ---------------------------------------------------------------------------
-- Equipe FROTTA
-- ---------------------------------------------------------------------------
select public.tst_entrar('e1', 'aal1');
select is_empty('select 1 from public.entidades', 'equipe sem segundo fator não vê clientes');

select public.tst_entrar('e2', 'aal2');
select throws_ok($$insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo)
  values (public.tst_id('0a'), 'manutencao', true, 'teste')$$, '42501', null, 'suporte não liga módulo');

select public.tst_entrar('e1', 'aal2');
select results_eq('select count(*)::int from public.entidades', array[3], 'equipe vê o cadastro de entidades');
select is_empty('select 1 from public.usuarios', 'equipe não vê usuários de cliente');
select is_empty('select 1 from public.unidades', 'equipe não vê unidades de cliente');
select is_empty('select 1 from public.exemplo_lancamento', 'equipe não vê lançamento de cliente');
select isnt_empty($$update public.entidade_modulos set ativo = false, motivo = 'fim do contrato'
  where entidade_id = public.tst_id('0a') and modulo = 'combustivel' returning modulo$$, 'equipe desliga módulo');

select public.tst_entrar('a2', 'aal1');
select throws_ok($$insert into public.exemplo_lancamento (entidade_id, unidade_id, modulo, descricao)
  values (public.tst_id('0a'), public.tst_id('d1'), 'combustivel', 'x')$$,
  '42501', null, 'módulo desligado recusa lançamento novo');
select isnt_empty('select 1 from public.exemplo_lancamento', 'o lançamento antigo continua visível');

-- ---------------------------------------------------------------------------
-- Auditoria imutável, mesmo para o dono
-- ---------------------------------------------------------------------------
reset role;
select throws_ok($$update public.auditoria set acao = 'x'$$, 'P0001', null, 'auditoria não altera');
select throws_ok('delete from public.auditoria', 'P0001', null, 'auditoria não apaga');
select throws_ok('truncate public.auditoria', 'P0001', null, 'auditoria não esvazia');

select * from finish();
rollback;
