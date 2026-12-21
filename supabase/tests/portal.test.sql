-- Etapa 10a: Portal da Transparência. Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
grant execute on function public.tst_id(text) to anon, authenticated, service_role;

insert into public.municipios values ('995', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '995', 'P', 'Prefeitura Fictícia A', '00000000001249', 'PPA', 'ativa'),
  (public.tst_id('0b'), '995', 'C', 'Câmara Fictícia B', '00000000001320', 'PPB', 'ativa');
insert into public.veiculos (id, entidade_id, placa, marca, modelo, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo, vinculacao,
  data_entrada, odometro, capacidade_tanque)
values (public.tst_id('c1'), public.tst_id('0a'), 'AAA0A00', 'Marca', 'Modelo', 2020, 2020, 'D', 'Z', 'P', date '2026-01-02', 100, 60),
  (public.tst_id('c2'), public.tst_id('0b'), 'BBB0B00', 'Marca', 'Outro', 2020, 2020, 'D', 'Z', 'P', date '2026-01-02', 100, 60);
insert into public.fornecedores (entidade_id, tipo, tipo_doc, documento, nome, endereco) values
  (public.tst_id('0a'), 'posto', '1', '00000000000191', 'Posto Fictício', 'Rua Fictícia, 1'),
  (public.tst_id('0a'), 'oficina', '2', '00000000191', 'Pessoa Física Fictícia', 'Rua Particular, 2');

select ok(not has_function_privilege('anon', 'public.pedir_informacao(text, text, text, text, text, text)', 'execute'), 'pedido só pelo servidor');
select ok(not has_function_privilege('authenticated', 'public.pedir_informacao(text, text, text, text, text, text)', 'execute'), 'nem com sessão');
select ok(not has_function_privilege('authenticated', 'app.custos(uuid, date, date)', 'execute'), 'custo de qualquer entidade não é chamável');

set local role anon;
select is(public.portal_dados('00000000001249', 'veiculos'), null, 'sem decisão, desligado');
reset role;
insert into public.portal_decisoes (entidade_id, ligado, motivo, decidido_em) values (public.tst_id('0a'), true, 'Publicar a frota', now() - interval '1 hour');

set local role anon;
select is(jsonb_array_length(public.portal_dados('00000000001249', 'veiculos')), 1, 'só os veículos da entidade');
select is(public.portal_dados('00000000001320', 'veiculos'), null, 'a outra continua fora do ar');
select is(public.portal_dados('00000000001249', 'usuarios'), null, 'recurso desconhecido');
select ok(public.portal_dados('00000000001249', 'fornecedores')::text not like '%"00000000191"%'
  and public.portal_dados('00000000001249', 'fornecedores')::text not like '%Rua Particular%', 'pessoa física sem CPF nem endereço');
select ok(public.portal_dados('00000000001249', 'fornecedores')::text like '%Rua Fictícia, 1%', 'empresa com endereço');
select lives_ok(format('select public.portal_dados(%L, %L)', '00000000001249', r), r || ' monta')
from unnest(array['entidade', 'gastos', 'abastecimentos', 'manutencoes', 'locacoes', 'contratos']) r;
reset role;

set local role service_role;
select matches(public.pedir_informacao('00000000001249', 'Cidadão Fictício', '00000000191', 'a@exemplo.test', 'Combustível', 'Total gasto por secretaria em 2026.'),
  '^LAI-[0-9]{4}-0001$', 'primeiro protocolo');
select matches(public.pedir_informacao('00000000001249', 'Cidadão Fictício', '00000000191', 'a@exemplo.test', 'Combustível', 'Total gasto por veículo em 2026.'),
  '^LAI-[0-9]{4}-0002$', 'segundo protocolo');
select throws_ok($$select public.pedir_informacao('00000000001320', 'Cidadão Fictício', '00000000191', 'a@exemplo.test', 'Combustível', 'Total gasto por secretaria em 2026.')$$,
  'P0001', null, 'portal desligado não recebe pedido');
reset role;
select is((select count(*)::integer from public.auditoria where alvo_tabela = 'pedidos_lai' and depois ? 'documento'), 0, 'a trilha não guarda o documento');

insert into public.portal_decisoes (entidade_id, ligado, motivo) values (public.tst_id('0a'), false, 'Manutenção da página');
set local role anon;
select is(public.portal_dados('00000000001249', 'veiculos'), null, 'desligado, sai do ar');
reset role;

select * from finish();
rollback;
