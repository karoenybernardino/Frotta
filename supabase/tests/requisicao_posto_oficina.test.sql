-- Requisição de abastecimento, cotas, nota do posto, cotação de manutenção e acesso de fora (Etapa 8b).
-- Tudo fictício, ROLLBACK no fim.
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
  'public.vincular_fornecedor(uuid, uuid)', 'public.definir_regra_abastecimento(boolean, integer)',
  'public.emitir_requisicao(uuid, uuid, text, numeric)', 'public.cancelar_requisicao(uuid, text)',
  'public.consultar_requisicao(text)', 'public.confirmar_requisicao(text, integer, numeric, numeric, text, text)',
  'public.definir_cota(uuid, uuid, numeric)', 'public.desativar_cota(uuid)', 'public.cotas_com_consumo()',
  'public.registrar_nota_posto(uuid, text, date, date, numeric, text)', 'public.enviar_pedido_servico(uuid, text, text, uuid[])',
  'public.orcar_servico(uuid, numeric, integer, text)', 'public.escolher_cotacao(uuid, text)',
  'public.cancelar_pedido_servico(uuid, text)', 'public.concluir_servico_oficina(uuid, date)']) f;
select ok(not has_function_privilege('authenticated', 'app.gravar_abastecimento_em(uuid, uuid, date, time, integer, text, text, numeric, numeric, numeric, text, uuid, text, text, text, text[], text)', 'execute'),
  'o miolo do abastecimento não é chamado de fora');
select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta')
from unnest(array['acessos_fornecedor', 'entidade_regras', 'requisicoes', 'cotas', 'notas_posto', 'pedidos_servico', 'cotacoes_servico']) t;
select table_privs_are('public', t, 'anon', array[]::text[], t || ': anon sem privilégio')
from unnest(array['acessos_fornecedor', 'entidade_regras', 'requisicoes', 'cotas', 'notas_posto', 'pedidos_servico', 'cotacoes_servico']) t;

-- a2 gestor; a3 responsável da Saúde; a4 responsável de Obras; a5 controle interno; a6 administrador;
-- p1 e p2 postos; o1 e o2 oficinas; b2 gestor da entidade B.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','a5','a6','p1','p2','o1','o2','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','a5','a6','p1','p2','o1','o2','b2']) p;
insert into public.municipios values ('992', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '992', 'P', 'Prefeitura Fictícia A', '00000000000510', 'AAA', 'ativa'),
  (public.tst_id('0b'), '992', 'C', 'Câmara Fictícia B', '00000000000600', 'BBB', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values
  (public.tst_id('0a'), 'combustivel', true, 'contrato'), (public.tst_id('0a'), 'manutencao', true, 'contrato');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
select public.tst_id(p), public.tst_id(e), c, 'Pessoa ' || p, false
from (values ('a2','0a','AAA-0030'), ('a3','0a','AAA-0031'), ('a4','0a','AAA-0032'), ('a5','0a','AAA-0033'), ('a6','0a','AAA-0034'),
  ('p1','0a','AAA-0035'), ('p2','0a','AAA-0036'), ('o1','0a','AAA-0037'), ('o2','0a','AAA-0038'), ('b2','0b','BBB-0030')) t(p, e, c);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a5'), null, 'controle_interno'),
  (public.tst_id('0a'), public.tst_id('a6'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('p1'), null, 'posto'),
  (public.tst_id('0a'), public.tst_id('p2'), null, 'posto'),
  (public.tst_id('0a'), public.tst_id('o1'), null, 'oficina'),
  (public.tst_id('0a'), public.tst_id('o2'), null, 'oficina'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome)
values (public.tst_id('e1'), public.tst_id('0a'), extract(year from now() at time zone 'America/Fortaleza')::integer, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id)
values (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e1'), '1001', 'Hospital', public.tst_id('d1'));
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome) values
  (public.tst_id('b1'), public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício Um'),
  (public.tst_id('b2'), public.tst_id('0a'), 'posto', '1', '00000000000272', 'Posto Fictício Dois'),
  (public.tst_id('b3'), public.tst_id('0a'), 'oficina', '1', '00000000000353', 'Oficina Fictícia Um'),
  (public.tst_id('b4'), public.tst_id('0a'), 'oficina', '1', '00000000000434', 'Oficina Fictícia Dois');
-- c1 diesel da Saúde, tanque 60 L.
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, capacidade_tanque)
values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', '2024-01-02', 100, 60);
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
values (public.tst_id('d5'), public.tst_id('0a'), public.tst_id('c1'), public.tst_id('f1'),
  extract(year from now() at time zone 'America/Fortaleza')::integer, make_date(extract(year from now() at time zone 'America/Fortaleza')::integer, 1, 1),
  100, '2', extract(year from now() at time zone 'America/Fortaleza')::integer * 100 + 1);

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Acesso de fora: só o administrador vincula, e o tipo tem de combinar
-- ---------------------------------------------------------------------------
select public.tst_entrar('a2');
select throws_ok($$select public.vincular_fornecedor(public.tst_id('p1'), public.tst_id('b1'))$$, '42501', null, 'gestor não vincula');
select public.tst_entrar('a6');
select throws_ok($$select public.vincular_fornecedor(public.tst_id('p1'), public.tst_id('b3'))$$, 'P0001', null, 'posto com oficina recusa');
select throws_ok($$select public.vincular_fornecedor(public.tst_id('a3'), public.tst_id('b1'))$$, 'P0001', null, 'quem não é posto recusa');
select lives_ok($$select public.vincular_fornecedor(public.tst_id('p1'), public.tst_id('b1'))$$, 'administrador vincula o posto');
select lives_ok($$select public.vincular_fornecedor(public.tst_id('p2'), public.tst_id('b2'))$$, 'vincula o outro posto');
select lives_ok($$select public.vincular_fornecedor(public.tst_id('o1'), public.tst_id('b3'))$$, 'vincula a oficina');
select lives_ok($$select public.vincular_fornecedor(public.tst_id('o2'), public.tst_id('b4'))$$, 'vincula a outra oficina');

-- ---------------------------------------------------------------------------
-- Emitir
-- ---------------------------------------------------------------------------
select public.tst_entrar('a5');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 30)$$, '42501', null, 'controle interno não emite');
select public.tst_entrar('a4');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 30)$$, '42501', null, 'responsável de outra secretaria não emite');
select public.tst_entrar('b2');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 30)$$, '42501', null, 'outra entidade não emite');
select public.tst_entrar('a3');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b3'), 'D', 30)$$, 'P0001', 'Escolha um posto ativo da lista.', 'oficina não é posto');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'G', 30)$$, 'P0001', 'O combustível é diferente do cadastrado para este veículo.', 'combustível errado');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 61)$$, 'P0001', null, 'acima do tanque');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 0)$$, 'P0001', null, 'zero litro');

-- Cota do veículo: só o gestor define.
select throws_ok($$select public.definir_cota(public.tst_id('c1'), null, 50)$$, '42501', null, 'responsável não define cota');
select public.tst_entrar('a2');
select throws_ok($$select public.definir_cota(public.tst_id('c1'), public.tst_id('d1'), 50)$$, 'P0001', null, 'cota de veículo e secretaria juntos recusa');
select lives_ok($$select public.definir_cota(public.tst_id('c1'), null, 50)$$, 'gestor define a cota do veículo: 50 L');
select public.tst_entrar('a3');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 55)$$, 'P0001', null, 'acima da cota do mês');
select lives_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 30)$$, 'responsável da Saúde emite 30 L');
select throws_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 30)$$, 'P0001', null, 'a requisição aberta conta na cota (30 + 30 > 50)');
select is((select codigo from public.requisicoes), 'REQ-' || extract(year from now() at time zone 'America/Fortaleza')::integer || '-0001', 'o código segue o padrão');

-- ---------------------------------------------------------------------------
-- Posto: só vê o que é dele
-- ---------------------------------------------------------------------------
select public.tst_entrar('p2');
select is((select count(*)::integer from public.requisicoes), 0, 'o outro posto não vê a requisição');
select throws_ok($$select * from public.consultar_requisicao('REQ-2026-0001')$$, 'P0001', 'Código não encontrado. Confira com o motorista.', 'o outro posto não acha o código');
select public.tst_entrar('o1');
select throws_ok($$select * from public.consultar_requisicao('REQ-2026-0001')$$, '42501', null, 'oficina não consulta requisição');
select public.tst_entrar('p1');
select is((select count(*)::integer from public.requisicoes), 1, 'o posto dono vê a requisição');
select lives_ok($$select * from public.consultar_requisicao(lower((select codigo from public.requisicoes)))$$, 'o código vale em minúsculas');
select throws_ok($$select public.confirmar_requisicao((select codigo from public.requisicoes), 150, 31, 5.00, '52998224725', 'Servidor Fictício')$$,
  'P0001', null, 'acima dos litros autorizados');
select throws_ok($$select public.confirmar_requisicao((select codigo from public.requisicoes), 150, 30, 5.00, '11111111111', 'Servidor Fictício')$$,
  'P0001', 'O CPF do servidor não é válido.', 'CPF inválido recusa');
select lives_ok($$select public.confirmar_requisicao((select codigo from public.requisicoes), 150, 30, 5.00, '52998224725', 'Servidor Fictício')$$,
  'posto confirma: grava o abastecimento');
select throws_ok($$select public.confirmar_requisicao((select codigo from public.requisicoes), 160, 10, 5.00, '52998224725', 'Servidor Fictício')$$,
  'P0001', 'Este QR já foi usado.', 'o código só vale uma vez');
select throws_ok($$select public.lancar_abastecimento(public.tst_id('c1'), current_date, null, 170, 'D', '1', 10, 5, 50, '1', public.tst_id('b1'), '52998224725', 'X', '', '{}')$$,
  '42501', null, 'posto não lança pela porta do gestor');
select is((select count(*)::integer from public.abastecimentos), 0, 'o posto não lê a tabela de abastecimentos');

-- ---------------------------------------------------------------------------
-- Bloqueio sem autorização prévia
-- ---------------------------------------------------------------------------
select public.tst_entrar('a2');
select is((select count(*)::integer from public.abastecimentos), 1, 'o gestor vê o abastecimento do posto');
select is((select situacao from public.requisicoes), 'confirmada', 'requisição confirmada');
select lives_ok($$select public.lancar_abastecimento(public.tst_id('c1'), (now() at time zone 'America/Fortaleza')::date, null, 200, 'D', '1', 10, 5, 50, '1', public.tst_id('b1'), '52998224725', 'Servidor Fictício', '', '{}')$$,
  'sem a regra ligada, o gestor lança como antes');
select throws_ok($$select public.definir_regra_abastecimento(true, 0)$$, 'P0001', null, 'validade zero recusa');
select lives_ok($$select public.definir_regra_abastecimento(true, 24)$$, 'liga a regra: exigir requisição');
select throws_ok($$select public.lancar_abastecimento(public.tst_id('c1'), (now() at time zone 'America/Fortaleza')::date, null, 300, 'D', '1', 10, 5, 50, '1', public.tst_id('b1'), '52998224725', 'Servidor Fictício', '', '{}')$$,
  'P0001', 'Esta entidade só aceita abastecimento com requisição prévia. Emita a requisição deste veículo neste posto antes.', 'sem requisição, o lançamento é recusado');
select public.tst_entrar('a3');
select throws_ok($$select public.definir_regra_abastecimento(false, 24)$$, '42501', null, 'responsável não muda a regra');
select lives_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 5)$$, 'nova requisição de 5 L');
select throws_ok($$select public.cancelar_requisicao((select id from public.requisicoes where situacao = 'emitida'), 'curto')$$, 'P0001', null, 'cancelar pede motivo');
select public.tst_entrar('a4');
select throws_ok($$select public.cancelar_requisicao((select id from public.requisicoes where situacao = 'emitida'), 'Motivo bem explicado aqui')$$, '42501', null, 'outra secretaria não cancela');
select public.tst_entrar('a3');
select lives_ok($$select public.cancelar_requisicao((select id from public.requisicoes where situacao = 'emitida'), 'Veículo foi para a oficina')$$, 'quem emitiu cancela');
select public.tst_entrar('p1');
select throws_ok($$select * from public.consultar_requisicao((select codigo from public.requisicoes where situacao = 'cancelada'))$$, 'P0001', 'Esta requisição foi cancelada.', 'posto vê "cancelada"');
select public.tst_entrar('a2');
select lives_ok($$select public.emitir_requisicao(public.tst_id('c1'), public.tst_id('b1'), 'D', 5)$$, 'gestor emite outra de 5 L');
select throws_ok($$select public.lancar_abastecimento(public.tst_id('c1'), (now() at time zone 'America/Fortaleza')::date, null, 300, 'D', '1', 6, 5, 30, '1', public.tst_id('b1'), '52998224725', 'Servidor Fictício', '', '{}')$$,
  'P0001', null, 'litros acima da requisição recusa');
select lives_ok($$select public.lancar_abastecimento(public.tst_id('c1'), (now() at time zone 'America/Fortaleza')::date, null, 300, 'D', '1', 5, 5, 25, '1', public.tst_id('b1'), '52998224725', 'Servidor Fictício', '', '{}')$$,
  'com a requisição, o lançamento passa e gasta a requisição');
select is((select count(*)::integer from public.requisicoes where situacao = 'emitida'), 0, 'não sobra requisição aberta');

-- ---------------------------------------------------------------------------
-- Nota do posto
-- ---------------------------------------------------------------------------
select throws_ok($$select public.registrar_nota_posto(public.tst_id('b3'), '1', current_date - 30, current_date, 100, '')$$, 'P0001', 'Escolha um posto da lista.', 'nota de oficina recusa');
select throws_ok($$select public.registrar_nota_posto(public.tst_id('b1'), '1', current_date, current_date - 1, 100, '')$$, 'P0001', null, 'período invertido recusa');
select lives_ok($$select public.registrar_nota_posto(public.tst_id('b1'), 'NF-1', current_date - 30, current_date + 1, 999.99, 'conferir')$$, 'registra a nota');
select is((select situacao from public.notas_posto where numero = 'NF-1'), 'divergente', 'valor diferente do sistema: divergente');
select throws_ok($$select public.registrar_nota_posto(public.tst_id('b1'), 'NF-1', current_date - 30, current_date, 100, '')$$, 'P0001', 'Esta nota já foi registrada para este posto.', 'nota repetida recusa');
select public.tst_entrar('a5');
select throws_ok($$select public.registrar_nota_posto(public.tst_id('b1'), 'NF-2', current_date - 30, current_date, 100, '')$$, '42501', null, 'controle interno não registra');
select is((select count(*)::integer from public.notas_posto), 1, 'controle interno lê as notas');
select public.tst_entrar('a3');
select is((select count(*)::integer from public.notas_posto), 0, 'responsável não lê as notas');

-- ---------------------------------------------------------------------------
-- Manutenção: pedido, orçamento, escolha
-- ---------------------------------------------------------------------------
select throws_ok($$select public.enviar_pedido_servico(public.tst_id('c1'), 'Freio fazendo barulho forte', 'alta', array[]::uuid[])$$, 'P0001', null, 'sem oficina recusa');
select throws_ok($$select public.enviar_pedido_servico(public.tst_id('c1'), 'Freio fazendo barulho forte', 'alta', array[public.tst_id('b1')])$$, 'P0001', null, 'posto não é oficina');
select lives_ok($$select public.enviar_pedido_servico(public.tst_id('c1'), 'Freio fazendo barulho forte', 'alta', array[public.tst_id('b3'), public.tst_id('b4')])$$, 'envia para duas oficinas');
select is((select count(*)::integer from public.cotacoes_servico), 2, 'o responsável vê as duas cotações');
select public.tst_entrar('a4');
select is((select count(*)::integer from public.pedidos_servico), 0, 'outra secretaria não vê o pedido');
select public.tst_entrar('o1');
select is((select count(*)::integer from public.cotacoes_servico), 1, 'a oficina vê só a sua cotação');
select is((select count(*)::integer from public.pedidos_servico), 1, 'e o pedido dela');
select throws_ok($$select public.orcar_servico((select id from public.cotacoes_servico), 0, 5, '')$$, 'P0001', null, 'valor zero recusa');
select lives_ok($$select public.orcar_servico((select id from public.cotacoes_servico), 800, 5, 'Pastilhas e disco')$$, 'oficina um orça R$ 800');
select public.tst_entrar('o2');
select throws_ok($$select public.orcar_servico((select id from public.cotacoes_servico where valor is not null), 100, 5, '')$$, '42501', null, 'oficina dois não mexe no orçamento da um');
select lives_ok($$select public.orcar_servico((select id from public.cotacoes_servico), 1000, 3, 'Mais rápido')$$, 'oficina dois orça R$ 1000');
select public.tst_entrar('a3');
select is((select count(*)::integer from public.cotacoes_servico where situacao = 'orcada'), 2, 'responsável vê os dois orçamentos');
select throws_ok($$select public.escolher_cotacao((select id from public.cotacoes_servico where valor = 1000), '')$$, 'P0001', null, 'escolher o mais caro sem motivo recusa');
select public.tst_entrar('a4');
select throws_ok($$select public.escolher_cotacao((select id from public.cotacoes_servico where valor = 800), '')$$, '42501', null, 'outra secretaria não escolhe');
select public.tst_entrar('a3');
select lives_ok($$select public.escolher_cotacao((select id from public.cotacoes_servico where valor = 1000), 'Prazo menor: o veículo está parado')$$, 'escolhe o mais caro com motivo');
select is((select count(*)::integer from public.cotacoes_servico where situacao = 'recusada'), 1, 'a outra fica recusada');
select throws_ok($$select public.escolher_cotacao((select id from public.cotacoes_servico where valor = 800), '')$$, 'P0001', null, 'pedido já decidido');
select public.tst_entrar('o1');
select throws_ok($$select public.concluir_servico_oficina((select id from public.cotacoes_servico), current_date)$$, 'P0001', null, 'oficina recusada não conclui');
select public.tst_entrar('o2');
select throws_ok($$select public.concluir_servico_oficina((select id from public.cotacoes_servico), current_date + 1)$$, 'P0001', null, 'conclusão no futuro recusa');
select lives_ok($$select public.concluir_servico_oficina((select id from public.cotacoes_servico), current_date)$$, 'oficina escolhida conclui');

-- ---------------------------------------------------------------------------
-- Isolamento entre entidades
-- ---------------------------------------------------------------------------
select public.tst_entrar('b2');
select is((select count(*)::integer from public.requisicoes), 0, 'outra entidade não vê requisições');
select is((select count(*)::integer from public.cotas), 0, 'nem cotas');
select is((select count(*)::integer from public.pedidos_servico), 0, 'nem pedidos de serviço');
select is((select count(*)::integer from public.entidade_regras), 0, 'nem a regra');
select is((select count(*)::integer from public.notas_posto), 0, 'nem notas');

select * from finish();
rollback;
