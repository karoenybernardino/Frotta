-- Caixa de entrada e assinatura (Etapa 8f). Tudo fictício, ROLLBACK no fim.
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
from unnest(array[
  'public.enviar_pedido(text, uuid, uuid, text, text, date, uuid, text, date)', 'public.tratar_pedido(uuid, text, uuid, text)',
  'public.pedir_assinatura(uuid, uuid[], date, text)', 'public.recusar_assinatura(uuid, text)', 'public.cancelar_assinatura(uuid)',
  'public.assinar_documento(uuid, uuid, text, inet, text)']) f;
select ok(not has_function_privilege('authenticated', 'public.assinar_documento(uuid, uuid, text, inet, text)', 'execute'),
  'só o servidor assina: authenticated não executa assinar_documento');
select ok(has_function_privilege('service_role', 'public.assinar_documento(uuid, uuid, text, inet, text)', 'execute'), 'o servidor assina');
select ok(has_function_privilege('anon', 'public.conferir_assinatura(text)', 'execute'), 'a conferência é pública');
select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta')
from unnest(array['pedidos', 'pedido_movimentos', 'assinaturas']) t;
select table_privs_are('public', t, 'anon', array[]::text[], t || ': anon sem privilégio')
from unnest(array['pedidos', 'pedido_movimentos', 'assinaturas']) t;

-- g gestor; r1 responsável da Saúde; r2 responsável de Obras; ci controle interno; b1 gestor da entidade B.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a0', 'a1', 'a2', 'a3', 'b1']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a0', 'a1', 'a2', 'a3', 'b1']) p;
insert into public.municipios values ('993', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '993', 'P', 'Prefeitura Fictícia A', '00000000000103', 'AAA', 'ativa'),
  (public.tst_id('0b'), '993', 'C', 'Câmara Fictícia B', '00000000000284', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras'),
  (public.tst_id('d3'), public.tst_id('0a'), 'Sem ninguém');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
select public.tst_id(p), public.tst_id(e), c, 'Pessoa ' || p, false
from (values ('a0', '0a', 'AAA-0020'), ('a1', '0a', 'AAA-0021'), ('a2', '0a', 'AAA-0022'), ('a3', '0a', 'AAA-0023'), ('b1', '0b', 'BBB-0020')) t(p, e, c);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a0'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a1'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a2'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a3'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b1'), null, 'gestor_geral');

insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro)
values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', '2024-01-02', 100);
-- Um documento já emitido (pela dona do banco, como a função de emissão faria).
insert into public.documentos (id, entidade_id, tipo, dono_tipo, dono_id, titulo, protocolo, versao, codigo, caminho, sha256)
values (public.tst_id('e1'), public.tst_id('0a'), 'ficha_veiculo', 'veiculo', public.tst_id('c1'), 'Ficha do veículo', 'AAA-2026-000001', 1,
  '0A1B-2C3D-4E5F', public.tst_id('0a') || '/doc1.pdf', repeat('a', 64));

create function public.tst_pedido(p_para uuid, p_unidade uuid) returns uuid language sql as $$
  select public.enviar_pedido('servico', p_para, p_unidade, 'Conserto da van', 'normal', null, public.tst_id('c1'),
    'A van da Saúde está sem freio e precisa de conserto.', null)
$$;
grant execute on function public.tst_pedido(uuid, uuid) to authenticated;

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Caixa
-- ---------------------------------------------------------------------------
select public.tst_entrar('a1');
select throws_ok($$select public.tst_pedido(public.tst_id('a1'), null)$$, 'P0001', 'Escolha outra pessoa para receber: não dá para enviar para si mesmo.', 'não envia para si');
select throws_ok($$select public.tst_pedido(null, null)$$, 'P0001', 'Escolha uma pessoa ou uma secretaria para receber.', 'sem destino recusa');
select throws_ok($$select public.tst_pedido(public.tst_id('a2'), public.tst_id('d2'))$$, 'P0001', null, 'pessoa e secretaria juntas recusa');
select throws_ok($$select public.tst_pedido(null, public.tst_id('d3'))$$, 'P0001', 'Esta secretaria ainda não tem ninguém para receber. Envie para uma pessoa.', 'secretaria vazia recusa');
select throws_ok($$select public.tst_pedido(public.tst_id('b1'), null)$$, 'P0001', null, 'pessoa de outra entidade recusa');
select throws_ok($$select public.enviar_pedido('servico', public.tst_id('a2'), null, 'Conserto', 'normal', date '2000-01-01', null, 'A van está sem freio e precisa de conserto.', null)$$,
  'P0001', 'O prazo não pode ser de ontem ou antes.', 'prazo no passado recusa');
create temp table p as select public.tst_pedido(public.tst_id('a2'), null) as pessoa, public.tst_pedido(null, public.tst_id('d2')) as secretaria;
grant select on p to authenticated;
select is((select numero from public.pedidos where id = (select secretaria from p)), 2, 'número sequencial no ano');
select is((select count(*)::integer from public.pedido_movimentos where pedido_id = (select pessoa from p)), 1, 'o envio entra no histórico');

select throws_ok($$select public.tratar_pedido((select pessoa from p), 'concluir', null, 'Feito.   ')$$, '42501', null, 'quem enviou não conclui o pedido');

select public.tst_entrar('a2');
select is((select count(*)::integer from public.pedidos), 2, 'quem recebe lê (pessoa e secretaria)');
select throws_ok($$select public.tratar_pedido((select pessoa from p), 'devolver', null, 'ok')$$, 'P0001', 'Escreva um comentário (pelo menos 5 letras).', 'devolver pede comentário');
select lives_ok($$select public.tratar_pedido((select secretaria from p), 'analisar', null, null)$$, 'quem é da secretaria assume o pedido');
select is((select para_id from public.pedidos where id = (select secretaria from p)), public.tst_id('a2'), 'o pedido passa a ser dele');
select lives_ok($$select public.tratar_pedido((select pessoa from p), 'despachar', public.tst_id('a0'), 'Vai para o gestor decidir.')$$, 'despacha');
select throws_ok($$select public.tratar_pedido((select pessoa from p), 'concluir', null, 'Concluído por engano.')$$, '42501', null, 'depois de despachar, já não é dele');

select public.tst_entrar('a1');
select throws_ok($$select public.tratar_pedido((select secretaria from p), 'concluir', null, 'Concluído por engano.')$$, '42501', null, 'responsável de outra secretaria não trata');

select public.tst_entrar('a0');
select is(public.contagem_caixa(), 1, 'o atalho conta o pedido que espera o gestor');
select lives_ok($$select public.tratar_pedido((select pessoa from p), 'devolver', null, 'Falta o orçamento do conserto.')$$, 'devolve a quem enviou');
select is((select para_id from public.pedidos where id = (select pessoa from p)), public.tst_id('a1'), 'volta para quem enviou');
select public.tst_entrar('a1');
select lives_ok($$select public.tratar_pedido((select pessoa from p), 'concluir', null, 'Orçamento anexado e conserto feito.')$$, 'quem recebeu de volta conclui');
select throws_ok($$select public.tratar_pedido((select pessoa from p), 'analisar', null, null)$$, 'P0001', 'Este pedido já foi concluído.', 'concluído não muda');
select is((select count(*)::integer from public.pedido_movimentos where pedido_id = (select pessoa from p)), 4, 'histórico: enviado, despachado, devolvido, concluído');

select public.tst_entrar('a3');
select is((select count(*)::integer from public.pedidos), 2, 'controle interno lê tudo');
select throws_ok($$select public.tratar_pedido((select secretaria from p), 'analisar', null, null)$$, '42501', null, 'mas não trata');
select public.tst_entrar('b1');
select is((select count(*)::integer from public.pedidos) + (select count(*)::integer from public.pedido_movimentos), 0, 'outra entidade não vê a caixa');

-- ---------------------------------------------------------------------------
-- Assinatura
-- ---------------------------------------------------------------------------
select public.tst_entrar('a0');
select throws_ok($$select public.pedir_assinatura(public.tst_id('e1'), array[]::uuid[], null, null)$$, 'P0001', 'Escolha de 1 a 10 pessoas para assinar.', 'sem assinante recusa');
select throws_ok($$select public.pedir_assinatura(public.tst_id('e1'), array[public.tst_id('b1')], null, null)$$, 'P0001', 'Escolha só pessoas ativas desta entidade.', 'assinante de outra entidade recusa');
select throws_ok($$select public.pedir_assinatura(public.tst_id('e1'), array[public.tst_id('a1')], date '2000-01-01', null)$$, 'P0001', null, 'prazo no passado recusa');
select lives_ok($$select public.pedir_assinatura(public.tst_id('e1'), array[public.tst_id('a1'), public.tst_id('a2')], null, 'Assinar até sexta.')$$, 'pede a assinatura de duas pessoas');
select throws_ok($$select public.pedir_assinatura(public.tst_id('e1'), array[public.tst_id('a1')], null, null)$$, 'P0001', 'Este documento já foi pedido a uma das pessoas escolhidas.', 'não pede duas vezes');
select is((select count(*)::integer from public.assinaturas), 2, 'quem pediu vê os pedidos');

select public.tst_entrar('a1');
select is((select count(*)::integer from public.assinaturas), 1, 'cada um vê a sua assinatura');
select throws_ok($$select public.assinar_documento((select id from public.assinaturas), public.tst_id('a1'), 'Responsável', null, null)$$, '42501', null,
  'pelo banco, com a sessão da pessoa, não assina');
select throws_ok($$select public.recusar_assinatura((select id from public.assinaturas), 'curto')$$, 'P0001', 'Explique o motivo (pelo menos 10 letras).', 'recusa pede motivo');
select throws_ok($$select public.cancelar_assinatura((select id from public.assinaturas))$$, '42501', null, 'quem assina não cancela o pedido');
select public.tst_entrar('a3');
select is((select count(*)::integer from public.assinaturas), 2, 'controle interno lê as assinaturas');

-- O servidor assina depois de conferir a senha (aqui, como a dona do banco).
reset role;
select is((select length(public.assinar_documento((select id from public.assinaturas where assinante_id = public.tst_id('a1')),
  public.tst_id('a1'), 'Responsável pelo transporte', '203.0.113.7', 'teste'))), 14, 'assina e devolve o código da assinatura');
select throws_ok($$select public.assinar_documento((select id from public.assinaturas where assinante_id = public.tst_id('a1')),
  public.tst_id('a1'), 'Responsável', null, null)$$, 'P0001', 'Esta assinatura já foi feita, recusada ou cancelada.', 'não assina duas vezes');
select throws_ok($$select public.assinar_documento((select id from public.assinaturas where assinante_id = public.tst_id('a2')),
  public.tst_id('a1'), 'Responsável', null, null)$$, '42501', null, 'ninguém assina pelo outro');
set local role authenticated;
select public.tst_entrar('a2');
select lives_ok($$select public.recusar_assinatura((select id from public.assinaturas), 'Não conheço este documento.')$$, 'recusa com motivo');
select throws_ok($$select public.recusar_assinatura((select id from public.assinaturas), 'Não conheço este documento.')$$, 'P0001', null, 'recusada não muda');

-- Conferência pública: só quem assinou aparece.
select public.tst_entrar('b1');
select is((select count(*)::integer from public.conferir_assinatura('0a1b-2c3d-4e5f') where assinante is not null), 1, 'a conferência mostra só quem assinou');
select is((select cargo from public.conferir_assinatura('0A1B-2C3D-4E5F')), 'Responsável pelo transporte', 'com cargo');
select is((select count(*)::integer from public.conferir_assinatura('0000-0000-0000')), 0, 'código que não existe não devolve nada');
select is((select count(*)::integer from public.assinaturas), 0, 'mas a tabela continua fechada para outra entidade');

reset role;
select * from finish();
rollback;
