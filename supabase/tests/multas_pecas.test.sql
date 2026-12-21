-- Etapa 9b: multas, vencimentos, sinistros, despesas, peças e leilão. Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', 'aal2')::text, true);
$$;
create function public.tst_ano() returns integer language sql stable as
  $$ select extract(year from now() at time zone 'America/Fortaleza')::integer - 1 $$;
create function public.tst_dia(m integer, d integer) returns date language sql stable as
  $$ select make_date(public.tst_ano(), m, d) $$;
grant execute on function public.tst_id(text), public.tst_entrar(text), public.tst_ano(), public.tst_dia(integer, integer) to authenticated;

insert into auth.users (id, email) select public.tst_id(p), p || '@exemplo.test' from unnest(array['a2','a3','a4','a5','b2']) p;
insert into auth.sessions (id, user_id) select public.tst_id(p), public.tst_id(p) from unnest(array['a2','a3','a4','a5','b2']) p;
insert into public.municipios values ('993', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '993', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '993', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo) values
  (public.tst_id('0a'), 'manutencao', true, 'contrato'), (public.tst_id('0a'), 'multas_sinistros', true, 'contrato');
insert into public.unidades (id, entidade_id, nome) values
  (public.tst_id('d1'), public.tst_id('0a'), 'Saúde'), (public.tst_id('d2'), public.tst_id('0a'), 'Obras');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('a3'), public.tst_id('0a'), 'AAA-0003', 'Pessoa a3', false),
  (public.tst_id('a4'), public.tst_id('0a'), 'AAA-0004', 'Pessoa a4', false),
  (public.tst_id('a5'), public.tst_id('0a'), 'AAA-0005', 'Pessoa a5', false),
  (public.tst_id('b2'), public.tst_id('0b'), 'BBB-0002', 'Pessoa b2', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a2'), null, 'gestor_geral'),
  (public.tst_id('0a'), public.tst_id('a3'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a4'), public.tst_id('d2'), 'responsavel_transporte'),
  (public.tst_id('0a'), public.tst_id('a5'), null, 'controle_interno'),
  (public.tst_id('0b'), public.tst_id('b2'), null, 'gestor_geral');
insert into public.orgaos (id, entidade_id, exercicio, codigo, nome) values
  (public.tst_id('e0'), public.tst_id('0a'), public.tst_ano(), '10', 'Saúde Fictícia');
insert into public.unidades_orcamentarias (id, entidade_id, orgao_id, codigo, nome, unidade_id) values
  (public.tst_id('f1'), public.tst_id('0a'), public.tst_id('e0'), '1001', 'Hospital', public.tst_id('d1'));
insert into public.fornecedores (id, entidade_id, tipo, tipo_doc, documento, nome) values
  (public.tst_id('b1'), public.tst_id('0a'), 'oficina', '1', '00000000000191', 'Oficina Fictícia');
insert into public.veiculos (id, entidade_id, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, capacidade_tanque)
values (public.tst_id('c1'), public.tst_id('0a'), 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', public.tst_dia(1, 2), 100, 60);
insert into public.destinacoes (id, entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
values (public.tst_id('d9'), public.tst_id('0a'), public.tst_id('c1'), public.tst_id('f1'), public.tst_ano(), public.tst_dia(1, 10), 100, '2', public.tst_ano() * 100 + 1);
insert into public.condutores (id, entidade_id, unidade_id, nome, matricula, vinculo, cpf, rg, cnh_numero, cnh_categoria, primeira_habilitacao, cnh_validade)
values (public.tst_id('c9'), public.tst_id('0a'), public.tst_id('d1'), 'Motorista Fictício', '123', 'efetivo', '52998224725', '123456',
  '00000000000', 'D', date '2010-01-01', date '2035-01-01');
insert into public.viagens (entidade_id, veiculo_id, condutor_id, saida_em, odometro_saida, retorno_em, odometro_retorno)
values (public.tst_id('0a'), public.tst_id('c1'), public.tst_id('c9'),
  (public.tst_dia(3, 5) + time '08:00') at time zone 'America/Fortaleza', 110,
  (public.tst_dia(3, 5) + time '17:00') at time zone 'America/Fortaleza', 150);

select table_privs_are('public', t, 'authenticated', array['SELECT'], t || ': só leitura direta')
from unnest(array['multas', 'vencimentos', 'sinistros', 'sinistro_orcamentos', 'despesas', 'pecas', 'movimentos_peca', 'processos_baixa']) t;
select ok(not has_function_privilege('anon', 'public.' || f, 'execute'), 'anon não executa ' || f)
from unnest(array['andar_multa(uuid, text, uuid, text, date, text)', 'registrar_vencimento(uuid, text, date, text)',
  'lancar_despesa(uuid, text, date, numeric, text, text)', 'saldos_pecas()', 'custos_veiculos(date, date)']) f;

set local role authenticated;
select public.tst_entrar('a2');

-- Multas: o condutor sai do registro de uso.
select lives_ok($$select public.registrar_multa(public.tst_id('c1'), 'AIT1', public.tst_dia(3, 5), '09:00', 'Rua Fictícia', '745-50', 'Velocidade', 'media', 130.16, 'DER-CE', public.tst_dia(3, 20))$$, 'registra com viagem no horário');
select results_eq($$select condutor_id, condutor_por, situacao, pontos, indicar_ate - recebida_em from public.multas where auto = 'AIT1'$$,
  $$values (public.tst_id('c9'), 'uso', 'pagar', 4, 30)$$, 'condutor apontado, 4 pontos, 30 dias');
select lives_ok($$select public.registrar_multa(public.tst_id('c1'), 'AIT2', public.tst_dia(3, 6), '09:00', 'Rua Fictícia', '745-50', 'Velocidade', 'gravissima', 293.47, 'DER-CE', public.tst_dia(3, 20))$$, 'registra sem viagem');
select results_eq($$select situacao, condutor_id from public.multas where auto = 'AIT2'$$, $$values ('indicar', null::uuid)$$, 'fica para indicar');
select throws_ok($$select public.registrar_multa(public.tst_id('c1'), 'ait1', public.tst_dia(3, 5), '09:00', 'Rua Fictícia', '745-50', 'Velocidade', 'media', 130.16, 'DER-CE', public.tst_dia(3, 20))$$, 'P0001', 'Já existe multa com este número de auto.', 'auto repetido');
select throws_ok($$select public.andar_multa((select id from public.multas where auto = 'AIT2'), 'pagar', p_data => public.tst_dia(3, 1), p_comprovante => 'REC 1')$$, 'P0001', null, 'pagamento antes da infração');
select lives_ok($$select public.andar_multa((select id from public.multas where auto = 'AIT2'), 'indicar', public.tst_id('c9'))$$, 'indica');
select lives_ok($$select public.andar_multa((select id from public.multas where auto = 'AIT2'), 'pagar', p_data => public.tst_dia(4, 1), p_comprovante => 'REC 1')$$, 'paga');
select throws_ok($$select public.andar_multa((select id from public.multas where auto = 'AIT2'), 'recorrer', p_motivo => 'Motivo fictício bem comprido')$$, 'P0001', 'Esta multa não está mais nesta etapa.', 'paga não recorre');

-- Vencimentos: o novo encerra o anterior.
select lives_ok($$select public.registrar_vencimento(public.tst_id('c1'), 'seguro', public.tst_dia(5, 1), 'APOL 1')$$, 'primeiro seguro');
select throws_ok($$select public.registrar_vencimento(public.tst_id('c1'), 'seguro', public.tst_dia(4, 1), 'APOL 2')$$, 'P0001', 'O novo vencimento precisa ser depois do atual.', 'não volta no tempo');
select lives_ok($$select public.registrar_vencimento(public.tst_id('c1'), 'seguro', public.tst_dia(6, 1), 'APOL 2')$$, 'renova');
select results_eq('select count(*)::integer from public.vencimentos where ativo', 'values (1)', 'um em vigor');

-- Sinistro: três orçamentos antes de liberar o reparo.
select lives_ok($$select public.registrar_sinistro(public.tst_id('c1'), 'acidente', public.tst_dia(4, 10), 'Rua Fictícia', null, '', 'BO 12345', 'Batida leve na traseira do veículo', false)$$, 'registra o sinistro');
select lives_ok($$select public.orcar_sinistro((select id from public.sinistros), 'Oficina 1', 1000, public.tst_dia(4, 11))$$, 'orçamento 1');
select throws_ok($$select public.encerrar_sinistro((select id from public.sinistros))$$, 'P0001', 'O reparo só começa com os três orçamentos.', 'um não basta');
select lives_ok($$select public.orcar_sinistro((select id from public.sinistros), 'Oficina 2', 1100, public.tst_dia(4, 11))$$, 'orçamento 2');
select lives_ok($$select public.orcar_sinistro((select id from public.sinistros), 'Oficina 3', 1200, public.tst_dia(4, 11))$$, 'orçamento 3');
select throws_ok($$select public.orcar_sinistro((select id from public.sinistros), 'Oficina 4', 900, public.tst_dia(4, 11))$$, 'P0001', 'Os três orçamentos já foram registrados.', 'não há quarto');
select lives_ok($$select public.encerrar_sinistro((select id from public.sinistros))$$, 'libera o reparo');

-- Despesas entram no custo; a cancelada sai.
select lives_ok($$select public.lancar_despesa(public.tst_id('c1'), 'lavagem', public.tst_dia(3, 7), 45, '', 'REC 8812')$$, 'lança');
select lives_ok($$select public.lancar_despesa(public.tst_id('c1'), 'pedagio', public.tst_dia(3, 8), 10, '', 'PED 1')$$, 'lança outra');
select lives_ok($$select public.cancelar_despesa((select id from public.despesas where comprovante = 'PED 1'), 'Lançada em veículo errado')$$, 'cancela');
select results_eq($$select despesas from public.custos_veiculos(public.tst_dia(3, 1), public.tst_dia(3, 31))$$, 'values (45.00::numeric)', 'custo soma só a ativa');

-- Peças: entrada por nota, saída em OS, nunca abaixo de zero.
select lives_ok($$select public.salvar_peca('Filtro de óleo', 'FO-1', 'filtros', 'unidade', 2, '', 'A1')$$, 'cadastra');
select throws_ok($$select public.salvar_peca('Outro', 'fo-1', 'filtros', 'unidade', 0, '', '')$$, 'P0001', 'Já existe peça com este código.', 'código repetido');
select lives_ok($$select public.entrar_peca((select id from public.pecas), 5, 20, 'NF 1', public.tst_id('b1'), public.tst_dia(3, 1))$$, 'entrada');
select lives_ok($$select public.abrir_ordem_servico('0001', public.tst_dia(3, 10), public.tst_id('b1'), '11090012', public.tst_dia(3, 10), '52998224725', 'Responsável Fictício', public.tst_id('c1'), 200, 100, 'Troca de óleo')$$, 'abre a OS');
select throws_ok($$select public.sair_peca((select id from public.pecas), 6, (select id from public.ordens_servico), 'Mecânico Fictício')$$, 'P0001', null, 'acima do saldo');
select lives_ok($$select public.sair_peca((select id from public.pecas), 4, (select id from public.ordens_servico), 'Mecânico Fictício')$$, 'saída na OS');
select results_eq('select saldo from public.saldos_pecas()', 'values (1.00::numeric)', 'saldo');

-- Leilão: cada etapa só abre com o anexo da anterior.
select lives_ok($$select public.abrir_processo_baixa(public.tst_id('c1'), 'inservivel', 'L-1', public.tst_dia(5, 1))$$, 'abre pelo laudo');
select throws_ok($$select public.avaliar_processo((select id from public.processos_baixa), 18500, public.tst_dia(5, 2))$$, 'P0001', 'Anexe o documento da etapa anterior antes de continuar.', 'sem o laudo anexado');
reset role;
insert into public.anexos (entidade_id, dono_tipo, dono_id, categoria, nome_arquivo, tipo, tamanho, sha256, caminho)
select public.tst_id('0a'), 'processo_baixa', p.id, c, c || '.pdf', 'application/pdf', 10, repeat('a', 64), public.tst_id('0a') || '/' || c
from public.processos_baixa p, unnest(array['laudo', 'avaliacao']) c;
set local role authenticated;
select public.tst_entrar('a2');
select throws_ok($$select public.leiloar_processo((select id from public.processos_baixa), 'ED-1', public.tst_dia(5, 3), 'Arrematante Fictício', 19000)$$, 'P0001', 'Registre a avaliação antes do leilão.', 'leilão sem avaliação');
select lives_ok($$select public.avaliar_processo((select id from public.processos_baixa), 18500, public.tst_dia(5, 2))$$, 'avalia');
select lives_ok($$select public.leiloar_processo((select id from public.processos_baixa), 'ED-1', public.tst_dia(5, 3), 'Arrematante Fictício', 19000)$$, 'leiloa');

-- Quem lê e quem não escreve.
select public.tst_entrar('a5');
select isnt_empty('select 1 from public.multas', 'controle interno lê');
select throws_ok($$select public.lancar_despesa(public.tst_id('c1'), 'lavagem', public.tst_dia(3, 7), 45, '', 'REC 1')$$, '42501', null, 'controle interno não lança');
select public.tst_entrar('a3');
select isnt_empty('select 1 from public.multas', 'responsável da secretaria lê as dele');
select is_empty('select 1 from public.pecas', 'responsável não lê o estoque');
select public.tst_entrar('a4');
select is_empty('select 1 from public.multas', 'outra secretaria não lê');
select is_empty('select 1 from public.sinistro_orcamentos', 'nem os orçamentos');
select public.tst_entrar('b2');
select is_empty('select 1 from public.multas', 'outra entidade não lê multa');
select is_empty('select 1 from public.despesas', 'nem despesa');
select is_empty('select 1 from public.processos_baixa', 'nem leilão');
select throws_ok($$select public.lancar_despesa(public.tst_id('c1'), 'lavagem', public.tst_dia(3, 7), 45, '', 'REC 1')$$, '42501', null, 'não lança em veículo alheio');

reset role;
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'multas'$$, 'multa fica na trilha');

select * from finish();
rollback;
