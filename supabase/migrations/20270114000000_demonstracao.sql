-- Dados da prefeitura fictícia do modo demonstração (decisão 0012).
-- A chave de serviço não escreve nestas tabelas; esta função grava só na entidade fixa.
create function public.semear_demonstracao(p_motorista uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade constant uuid := 'de300000-0000-4000-8000-000000000001';
  v_unidade constant uuid := 'de300000-0000-4000-8000-0000000000a1';
  v_cpf constant text := '52998224725';
  v_ano integer := extract(year from current_date);
  v_posto uuid;
  v_orgao uuid;
  v_uo uuid;
  v_veiculo uuid;
  v_destinacao uuid;
  v_data date;
  r record;
begin
  if exists (select 1 from public.veiculos where entidade_id = v_entidade) then
    return false;
  end if;

  insert into public.condutores (entidade_id, unidade_id, usuario_id, nome, matricula, vinculo, cpf, rg, cnh_numero,
    cnh_categoria, primeira_habilitacao, cnh_validade)
  values (v_entidade, v_unidade, p_motorista, 'Motorista Fictício', '1001', 'efetivo', v_cpf, '0000000', '00000000000',
    'D', date '2015-01-10', make_date(v_ano + 3, 1, 10));
  insert into public.fornecedores (entidade_id, tipo, tipo_doc, documento, nome)
  values (v_entidade, 'posto', '1', '11222333000181', 'Posto Fictício') returning id into v_posto;
  insert into public.orgaos (entidade_id, exercicio, codigo, nome)
  values (v_entidade, v_ano, '10', 'Saúde (fictício)') returning id into v_orgao;
  insert into public.unidades_orcamentarias (entidade_id, orgao_id, codigo, nome)
  values (v_entidade, v_orgao, '1001', 'Fundo de Saúde (fictício)') returning id into v_uo;

  for r in
    select * from (values
      (1, 'Fiat', 'Ambulância Ducato', 'FRT1A01'), (2, 'Volkswagen', 'Gol', 'FRT1A02'),
      (3, 'Mercedes', 'Ônibus escolar', 'FRT1A03'), (4, 'Toyota', 'Hilux', 'FRT1A04'),
      (5, 'Fiat', 'Strada', 'FRT1A05'), (6, 'Chevrolet', 'Onix', 'FRT1A06')) as v(n, marca, modelo, placa)
  loop
    insert into public.veiculos (entidade_id, marca, modelo, placa, ano_fabricacao, ano_modelo, combustivel, tipo_veiculo,
      vinculacao, data_entrada, odometro)
    values (v_entidade, r.marca, r.modelo, r.placa, 2022, 2022, 'D', 'Z', 'P', make_date(v_ano, 1, 1), 10000)
    returning id into v_veiculo;
    insert into public.destinacoes (entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
    values (v_entidade, v_veiculo, v_uo, v_ano, make_date(v_ano, 1, 2), 10000, '2', v_ano * 100 + 1)
    returning id into v_destinacao;

    -- Um abastecimento por semana nos últimos 2 meses, sem sair do exercício.
    for s in reverse 8..1 loop
      v_data := current_date - s * 7;
      continue when v_data < make_date(v_ano, 1, 2);
      insert into public.abastecimentos (entidade_id, veiculo_id, destinacao_id, fornecedor_id, data, odometro, combustivel,
        unidade_medida, quantidade, preco_unitario, valor_total, tipo_pagamento, cpf_responsavel, nome_responsavel,
        empenho, referencia)
      values (v_entidade, v_veiculo, v_destinacao, v_posto, v_data, 10000 + (9 - s) * (300 + r.n * 20), 'D',
        '1', 40, 6, 240, '1', v_cpf, 'Servidor Fictício', 'DEMO', to_char(v_data, 'YYYYMM')::integer);
    end loop;
  end loop;
  return true;
end
$$;
revoke execute on function public.semear_demonstracao(uuid) from public, anon, authenticated;
grant execute on function public.semear_demonstracao(uuid) to service_role;
