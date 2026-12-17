-- Planos preventivos, pneus, veículo substituto e tanque próprio (Etapa 8d). Tudo fictício, ROLLBACK no fim.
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
  'public.salvar_plano(uuid, text, text, integer, date, integer)', 'public.registrar_revisao(uuid, date, integer)',
  'public.atualizar_horimetro(uuid, integer)', 'public.desligar_plano(uuid)', 'public.planos_com_leitura()',
  'public.instalar_pneu(uuid, text, text, text, integer, numeric)', 'public.medir_sulco(uuid, numeric)', 'public.fazer_rodizio(uuid, uuid)',
  'public.pneus_com_km()', 'public.registrar_substituicao(uuid, uuid, text, date, date)', 'public.encerrar_substituicao(uuid, date)',
  'public.salvar_tanque(text, text, text, numeric, numeric)', 'public.registrar_entrada_tanque(uuid, date, numeric, numeric, text, text, uuid)',
  'public.registrar_saida_tanque(uuid, uuid, numeric, integer)', 'public.transferir_tanque(uuid, uuid, numeric)',
  'public.ajustar_tanque(uuid, numeric, text)', 'public.saldos_tanques()']) f;
select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta')
from unnest(array['planos_preventivos', 'pneus', 'substituicoes', 'tanques', 'movimentos_tanque']) t;
select table_privs_are('public', t, 'anon', array[]::text[], t || ': anon sem privilégio')
from unnest(array['planos_preventivos', 'pneus', 'substituicoes', 'tanques', 'movimentos_tanque']) t;

-- a2 gestor; a3 responsável da Saúde (d1); a4 responsável de Obras (d2); a5 controle interno; a6 fiscal do contrato; b2 gestor da entidade B.
insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','a5','a6','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','a5','a6','b2']) p;
insert into public.municipios values ('994', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '994', 'P', 'Prefeitura Fictícia A', '00000000000715', 'AAA', 'ativa'),
  (public.tst_id('0b'), '994', 'C', 'Câmara Fictícia B', '00000000000805', 'BBB', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values
  (public.tst_id('0a'), 'combustivel', true, 'contrato'), (public.tst_id('0a'), 'manutencao', true, 'contrato');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria)
select public.tst_id(p), public.tst_id(e), c, 'Pessoa ' || p, false
from (values ('a2','0a','AAA-0040'), ('a3','0a','AAA-0041'), ('a4','0a','AAA-0042'), ('a5','0a','AAA-0043'), ('a6','0a','AAA-0044'), ('b2','0b','BBB-0040')) t(p, e, c);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a5'), null, 'controle_interno'),
  (public.tst_id('0a'), public.tst_id('a6'), public.tst_id('d1'), 'fiscal_contrato'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome)
values (public.tst_id('e1'), public.tst_id('0a'), extract(year from now() at time zone 'America/Fortaleza')::integer, '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id) values
  (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e1'), '1001', 'Hospital', public.tst_id('d1')),
  (public.tst_id('f2'), public.tst_id('0a'), public.tst_id('e1'), '1002', 'Obras', public.tst_id('d2'));
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome)
values (public.tst_id('b1'), public.tst_id('0a'), 'posto', '1', '00000000000191', 'Distribuidora Fictícia');
-- c1, c2 diesel da Saúde; c3 diesel de Obras.
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao, data_entrada, odometro, capacidade_tanque)
select public.tst_id(x.id), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', '2024-01-02', 1000, 60
from (values ('c1'), ('c2'), ('c3')) x(id);
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
select public.tst_id(x.d), public.tst_id('0a'), public.tst_id(x.v), public.tst_id(x.uo),
  extract(year from now() at time zone 'America/Fortaleza')::integer,
  make_date(extract(year from now() at time zone 'America/Fortaleza')::integer, 1, 1), 1000, '2',
  extract(year from now() at time zone 'America/Fortaleza')::integer * 100 + 1
from (values ('d1', 'c1', 'f1'), ('d2', 'c2', 'f1'), ('d3', 'c3', 'f2')) x(d, v, uo);

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Planos preventivos
-- ---------------------------------------------------------------------------
select public.tst_entrar('a5');
select throws_ok($$select public.salvar_plano(public.tst_id('c1'), 'Troca de óleo', 'km', 10000, null, 1000)$$, '42501', null, 'controle interno não cria plano');
select public.tst_entrar('a4');
select throws_ok($$select public.salvar_plano(public.tst_id('c1'), 'Troca de óleo', 'km', 10000, null, 1000)$$, '42501', null, 'responsável de outra secretaria não cria plano');
select public.tst_entrar('b2');
select throws_ok($$select public.salvar_plano(public.tst_id('c1'), 'Troca de óleo', 'km', 10000, null, 1000)$$, '42501', null, 'outra entidade não cria plano');
select public.tst_entrar('a3');
select throws_ok($$select public.salvar_plano(public.tst_id('c1'), 'Troca de óleo', 'km', 0, null, 1000)$$, 'P0001', null, 'intervalo zero recusa');
select throws_ok($$select public.salvar_plano(public.tst_id('c1'), 'Revisão', 'meses', 6, null, null)$$, 'P0001', 'Informe a data da última revisão.', 'plano por meses pede a data');
select throws_ok($$select public.salvar_plano(public.tst_id('c1'), 'Troca de óleo', 'km', 10000, null, null)$$, 'P0001', null, 'plano por km pede a leitura');
select lives_ok($$select public.salvar_plano(public.tst_id('c1'), 'Troca de óleo', 'km', 10000, null, 500)$$, 'responsável da Saúde cria plano por km');
select lives_ok($$select public.salvar_plano(public.tst_id('c1'), 'Revisão geral', 'meses', 6, app.hoje() - 30, null)$$, 'plano por meses');
select lives_ok($$select public.salvar_plano(public.tst_id('c1'), 'Hidráulico', 'horas', 250, null, 100)$$, 'plano por horas');
select is((select atual from public.planos_com_leitura() where item = 'Troca de óleo'), 1000, 'o km de hoje vem do hodômetro');
select is((select atual from public.planos_com_leitura() where item = 'Hidráulico'), 100, 'as horas vêm da última leitura informada');
select lives_ok($$select public.atualizar_horimetro((select id from public.planos_preventivos where item = 'Hidráulico'), 180)$$, 'atualiza o horímetro');
select throws_ok($$select public.atualizar_horimetro((select id from public.planos_preventivos where item = 'Hidráulico'), 170)$$, 'P0001', null, 'horímetro não volta');
select throws_ok($$select public.atualizar_horimetro((select id from public.planos_preventivos where item = 'Troca de óleo'), 1200)$$, 'P0001', 'Só plano medido em horas usa o horímetro.', 'horímetro só para horas');
select throws_ok($$select public.registrar_revisao((select id from public.planos_preventivos where item = 'Troca de óleo'), app.hoje(), 400)$$, 'P0001', null, 'leitura menor que a anterior recusa');
select lives_ok($$select public.registrar_revisao((select id from public.planos_preventivos where item = 'Troca de óleo'), app.hoje(), 1000)$$, 'registra a revisão feita');
select is((select ultima_leitura from public.planos_preventivos where item = 'Troca de óleo'), 1000, 'a última leitura passa a ser a nova');
select public.tst_entrar('a4');
select is((select count(*)::integer from public.planos_preventivos), 0, 'outra secretaria não vê os planos');
select throws_ok($$select public.registrar_revisao((select id from public.planos_preventivos limit 1), app.hoje(), 1000)$$, '42501', null, 'e não registra revisão');
select public.tst_entrar('a5');
select is((select count(*)::integer from public.planos_preventivos), 3, 'controle interno lê os planos');
select public.tst_entrar('b2');
select is((select count(*)::integer from public.planos_com_leitura()), 0, 'outra entidade não lê planos');

-- ---------------------------------------------------------------------------
-- Pneus
-- ---------------------------------------------------------------------------
select public.tst_entrar('a3');
select throws_ok($$select public.instalar_pneu(public.tst_id('c1'), 'DE', 'F-001', 'Marca 275/80', 500, 9)$$, 'P0001', null, 'km abaixo da última leitura recusa');
select throws_ok($$select public.instalar_pneu(public.tst_id('c1'), 'DE', 'F-001', 'Marca 275/80', 1000, 31)$$, 'P0001', 'O sulco vai de 0 a 30 mm.', 'sulco fora da faixa');
select lives_ok($$select public.instalar_pneu(public.tst_id('c1'), 'DE', 'F-001', 'Marca 275/80', 1000, 9)$$, 'instala o pneu da frente esquerda');
select lives_ok($$select public.instalar_pneu(public.tst_id('c1'), 'DD', 'F-002', 'Marca 275/80', 1000, 8)$$, 'instala o da frente direita');
select throws_ok($$select public.instalar_pneu(public.tst_id('c1'), 'TE', 'F-001', '', 1000, 9)$$, 'P0001', 'Este número de fogo já está em um pneu em uso.', 'fogo repetido recusa');
select lives_ok($$select public.fazer_rodizio((select id from public.pneus where numero_fogo = 'F-001'), (select id from public.pneus where numero_fogo = 'F-002'))$$, 'faz o rodízio');
select is((select posicao from public.pneus where numero_fogo = 'F-001'), 'DD', 'o pneu F-001 foi para a direita');
select is((select posicao from public.pneus where numero_fogo = 'F-002'), 'DE', 'e o F-002 para a esquerda');
select throws_ok($$select public.fazer_rodizio((select id from public.pneus where numero_fogo = 'F-001'), (select id from public.pneus where numero_fogo = 'F-001'))$$, 'P0001', null, 'rodízio com ele mesmo recusa');
select throws_ok($$select public.medir_sulco((select id from public.pneus where numero_fogo = 'F-001'), 9.5)$$, 'P0001', null, 'sulco não aumenta');
select lives_ok($$select public.medir_sulco((select id from public.pneus where numero_fogo = 'F-001'), 1.5)$$, 'sulco diminui: 1,5 mm');
select lives_ok($$select public.instalar_pneu(public.tst_id('c1'), 'DD', 'F-003', '', 1000, 10)$$, 'trocar na posição ocupada');
select is((select count(*)::integer from public.pneus where ativo and posicao = 'DD'), 1, 'só um pneu ativo por posição');
select is((select count(*)::integer from public.pneus where not ativo and numero_fogo = 'F-001'), 1, 'o antigo saiu e fica no histórico');
select public.tst_entrar('a4');
select throws_ok($$select public.instalar_pneu(public.tst_id('c1'), 'TE', 'F-009', '', 1000, 9)$$, '42501', null, 'outra secretaria não instala');
select is((select count(*)::integer from public.pneus_com_km()), 0, 'e não vê os pneus');

-- ---------------------------------------------------------------------------
-- Veículo substituto
-- ---------------------------------------------------------------------------
select public.tst_entrar('a3');
select throws_ok($$select public.registrar_substituicao(public.tst_id('c1'), public.tst_id('c1'), 'OS 0001 na oficina', app.hoje(), null)$$, 'P0001', null, 'ele mesmo recusa');
select throws_ok($$select public.registrar_substituicao(public.tst_id('c1'), public.tst_id('c3'), 'OS 0001 na oficina', app.hoje(), null)$$, '42501', null, 'responsável não usa veículo de outra secretaria');
select throws_ok($$select public.registrar_substituicao(public.tst_id('c1'), public.tst_id('c2'), 'OS', app.hoje(), null)$$, 'P0001', null, 'motivo curto recusa');
select throws_ok($$select public.registrar_substituicao(public.tst_id('c1'), public.tst_id('c2'), 'OS 0001 na oficina', app.hoje(), app.hoje() - 1)$$, 'P0001', null, 'fim antes do início recusa');
select lives_ok($$select public.registrar_substituicao(public.tst_id('c1'), public.tst_id('c2'), 'OS 0001 na oficina', app.hoje() - 1, null)$$, 'registra a substituição');
select throws_ok($$select public.registrar_substituicao(public.tst_id('c2'), public.tst_id('c1'), 'OS 0002 na oficina', app.hoje(), null)$$, 'P0001', 'Um dos veículos já está em outra substituição ativa.', 'substituto já em substituição recusa');
select throws_ok($$select public.encerrar_substituicao((select id from public.substituicoes), app.hoje() + 1)$$, 'P0001', null, 'fim no futuro recusa');
select lives_ok($$select public.encerrar_substituicao((select id from public.substituicoes), app.hoje())$$, 'encerra');
select throws_ok($$select public.encerrar_substituicao((select id from public.substituicoes), app.hoje())$$, 'P0001', 'Esta substituição já foi encerrada.', 'não encerra duas vezes');
select lives_ok($$select public.registrar_substituicao(public.tst_id('c2'), public.tst_id('c1'), 'OS 0002 na oficina', app.hoje(), null)$$, 'depois de encerrar, os veículos ficam livres');

-- ---------------------------------------------------------------------------
-- Tanque próprio
-- ---------------------------------------------------------------------------
select public.tst_entrar('a3');
select throws_ok($$select public.salvar_tanque('Tanque 1', 'Garagem', 'D', 5000, 500)$$, '42501', null, 'responsável não cria tanque');
select public.tst_entrar('a2');
select throws_ok($$select public.salvar_tanque('Tanque 1', 'Garagem', 'X', 5000, 500)$$, 'P0001', null, 'combustível fora da lista');
select throws_ok($$select public.salvar_tanque('Tanque 1', 'Garagem', 'D', 5000, 6000)$$, 'P0001', null, 'mínimo acima da capacidade');
select lives_ok($$select public.salvar_tanque('Tanque 1', 'Garagem', 'D', 5000, 500)$$, 'gestor cria o tanque 1 (diesel, 5.000 L)');
select lives_ok($$select public.salvar_tanque('Tanque 2', 'Obras', 'D', 1000, 100)$$, 'e o tanque 2 (1.000 L)');
select lives_ok($$select public.salvar_tanque('Tanque G', 'Obras', 'G', 1000, 100)$$, 'e um de gasolina');
select throws_ok($$select public.salvar_tanque('Tanque 1', 'Garagem', 'D', 5000, 500)$$, 'P0001', 'Já existe um tanque com este nome.', 'nome repetido recusa');
select throws_ok($$select public.registrar_entrada_tanque((select id from public.tanques where nome = 'Tanque 1'), app.hoje() + 1, 1000, 5, 'NF-1', null, public.tst_id('b1'))$$, 'P0001', null, 'entrega no futuro recusa');
select throws_ok($$select public.registrar_entrada_tanque((select id from public.tanques where nome = 'Tanque 1'), app.hoje(), 6000, 5, 'NF-1', null, public.tst_id('b1'))$$, 'P0001', null, 'entrada acima da capacidade recusa');
select throws_ok($$select public.registrar_entrada_tanque((select id from public.tanques where nome = 'Tanque 1'), app.hoje(), 1000, 5, '', null, public.tst_id('b1'))$$, 'P0001', 'Informe o número da nota fiscal.', 'sem nota recusa');
select lives_ok($$select public.registrar_entrada_tanque((select id from public.tanques where nome = 'Tanque 1'), app.hoje(), 2000, 5.5, 'NF-1', '2026/001', public.tst_id('b1'))$$, 'entrada de 2.000 L');
select is((select saldo from public.saldos_tanques() where nome = 'Tanque 1'), 2000.000, 'saldo = 2.000 L');
select throws_ok($$select public.registrar_saida_tanque((select id from public.tanques where nome = 'Tanque G'), public.tst_id('c1'), 10, 1100)$$, 'P0001', 'O combustível do tanque não serve para este veículo.', 'diesel não abastece com gasolina');
select throws_ok($$select public.registrar_saida_tanque((select id from public.tanques where nome = 'Tanque 1'), public.tst_id('c1'), 3000, 1100)$$, 'P0001', null, 'saída maior que o saldo recusa');
select throws_ok($$select public.registrar_saida_tanque((select id from public.tanques where nome = 'Tanque 1'), public.tst_id('c1'), 50, 900)$$, 'P0001', null, 'hodômetro menor recusa');
select lives_ok($$select public.registrar_saida_tanque((select id from public.tanques where nome = 'Tanque 1'), public.tst_id('c1'), 50, 1100)$$, 'saída de 50 L para o c1');
select is((select saldo from public.saldos_tanques() where nome = 'Tanque 1'), 1950.000, 'saldo = 1.950 L');
select is((select atual from public.planos_com_leitura() where item = 'Troca de óleo'), 1100, 'a saída registra o hodômetro do veículo');
select throws_ok($$select public.transferir_tanque((select id from public.tanques where nome = 'Tanque 1'), (select id from public.tanques where nome = 'Tanque G'), 100)$$, 'P0001', 'Só se transfere entre tanques do mesmo combustível.', 'combustível diferente recusa');
select throws_ok($$select public.transferir_tanque((select id from public.tanques where nome = 'Tanque 1'), (select id from public.tanques where nome = 'Tanque 2'), 1500)$$, 'P0001', null, 'passa da capacidade do destino');
select lives_ok($$select public.transferir_tanque((select id from public.tanques where nome = 'Tanque 1'), (select id from public.tanques where nome = 'Tanque 2'), 400)$$, 'transfere 400 L');
select is((select saldo from public.saldos_tanques() where nome = 'Tanque 1'), 1550.000, 'origem = 1.550 L');
select is((select saldo from public.saldos_tanques() where nome = 'Tanque 2'), 400.000, 'destino = 400 L');
select throws_ok($$select public.ajustar_tanque((select id from public.tanques where nome = 'Tanque 2'), 400, 'Medição igual ao saldo do sistema.')$$, 'P0001', null, 'ajuste sem diferença recusa');
select throws_ok($$select public.ajustar_tanque((select id from public.tanques where nome = 'Tanque 2'), 390, 'curto')$$, 'P0001', null, 'ajuste sem justificativa recusa');
select lives_ok($$select public.ajustar_tanque((select id from public.tanques where nome = 'Tanque 2'), 390, 'Evaporação e erro de leitura da régua.')$$, 'ajuste de 400 para 390 L (2,5%)');
select is((select saldo from public.saldos_tanques() where nome = 'Tanque 2'), 390.000, 'o saldo passa a ser a medição');
select is((select acima_de_2pct from public.movimentos_tanque where tipo = 'ajuste'), true, 'diferença acima de 2% fica marcada');
select throws_ok($$update public.movimentos_tanque set litros = 1 where tipo = 'entrada'$$, '42501', null, 'movimento não se altera (sem privilégio)');

-- Leitura por papel e por entidade.
select public.tst_entrar('a6');
select is((select count(*)::integer from public.saldos_tanques()), 3, 'fiscal do contrato lê os saldos');
select throws_ok($$select public.ajustar_tanque((select id from public.tanques where nome = 'Tanque 2'), 380, 'Fiscal tentando ajustar o estoque.')$$, '42501', null, 'fiscal não ajusta');
select public.tst_entrar('a5');
select is((select count(*)::integer from public.movimentos_tanque where acima_de_2pct), 1, 'controle interno vê o ajuste marcado');
select public.tst_entrar('a3');
select throws_ok($$select * from public.saldos_tanques()$$, '42501', null, 'responsável não lê saldos');
select is((select count(*)::integer from public.tanques), 0, 'nem a tabela de tanques');
select public.tst_entrar('b2');
select is((select count(*)::integer from public.tanques), 0, 'outra entidade não vê tanques');
select is((select count(*)::integer from public.movimentos_tanque), 0, 'nem movimentos');
select is((select count(*)::integer from public.substituicoes), 0, 'nem substituições');
select is((select count(*)::integer from public.pneus), 0, 'nem pneus');

select * from finish();
rollback;
