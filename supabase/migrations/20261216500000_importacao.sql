-- Etapa 3e: importação da frota por planilha, tudo ou nada.
-- Plano: docs/fases/etapa-3e-importacao.md. Prova: supabase/tests/importacao.test.sql.
-- p_itens: [{"linha": 2, "veiculo": {...}, "destinacao": {"uo_id", "data", "finalidade"}, "locacao": {...}, "cessao": {...}}]

create function public.importar_frota(p_itens jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_item jsonb;
  v_veiculo uuid;
  v_destinacao uuid;
  v_ja boolean;
  v_total integer := 0;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if jsonb_array_length(p_itens) > 1000 then
    raise exception 'A planilha passa de 1000 linhas.' using errcode = 'P0001';
  end if;

  for v_item in select * from jsonb_array_elements(p_itens) loop
    begin
      v_ja := coalesce((v_item -> 'veiculo' ->> 'ja_no_sim')::boolean, false);
      insert into public.veiculos (entidade_id, renavam, placa, chassi, marca, modelo, cor, ano_fabricacao, ano_modelo,
        combustivel, tipo_veiculo, tipo_doc_proprietario, doc_proprietario, nome_proprietario, cidade_emplacamento,
        uf_emplacamento, vinculacao, tombo, medidor, odometro, data_entrada, ja_no_sim)
      select v_entidade, v.renavam, v.placa, v.chassi, v.marca, v.modelo, v.cor, v.ano_fabricacao, v.ano_modelo,
        v.combustivel, v.tipo_veiculo, v.tipo_doc_proprietario, v.doc_proprietario, v.nome_proprietario, v.cidade_emplacamento,
        v.uf_emplacamento, v.vinculacao, v.tombo, v.medidor, v.odometro, v.data_entrada, v_ja
      from jsonb_populate_record(null::public.veiculos, v_item -> 'veiculo') v
      returning id into v_veiculo;

      if jsonb_typeof(v_item -> 'destinacao') = 'object' then
        v_destinacao := app.incluir_destinacao(v_veiculo, (v_item -> 'destinacao' ->> 'uo_id')::uuid,
          (v_item -> 'destinacao' ->> 'data')::date, (v_item -> 'veiculo' ->> 'odometro')::integer,
          v_item -> 'destinacao' ->> 'finalidade', false);
        if v_ja then
          update public.destinacoes set ja_no_sim = true where id = v_destinacao;
        end if;
      end if;

      if jsonb_typeof(v_item -> 'locacao') = 'object' then
        insert into public.locacoes (entidade_id, veiculo_id, cpf_gestor, numero, data_contrato, tipo_doc_locador,
          doc_locador, nome_locador, forma_cobranca, custo_unitario, ja_no_sim)
        select v_entidade, v_veiculo, l.cpf_gestor, l.numero, l.data_contrato, l.tipo_doc_locador, l.doc_locador,
          l.nome_locador, l.forma_cobranca, l.custo_unitario, v_ja
        from jsonb_populate_record(null::public.locacoes, v_item -> 'locacao') l;
      end if;

      if jsonb_typeof(v_item -> 'cessao') = 'object' then
        insert into public.cessoes (entidade_id, veiculo_id, numero, data_termo, quem_cedeu, inicio, fim_previsto,
          cpf_cessionario, nome_cessionario, objeto, ja_no_sim)
        select v_entidade, v_veiculo, c.numero, c.data_termo, c.quem_cedeu, c.inicio, c.fim_previsto, c.cpf_cessionario,
          c.nome_cessionario, c.objeto, v_ja
        from jsonb_populate_record(null::public.cessoes, v_item -> 'cessao') c;
      end if;
    exception
      -- Qualquer linha ruim desfaz a planilha inteira; a mensagem diz qual, sem repetir dado.
      when unique_violation then
        raise exception 'Linha %: este veículo ou contrato já está cadastrado.', v_item ->> 'linha' using errcode = 'P0001';
      when others then
        raise exception 'Linha %: %', v_item ->> 'linha',
          case when sqlstate = 'P0001' then sqlerrm else 'o banco recusou os dados desta linha.' end using errcode = 'P0001';
    end;
    v_total := v_total + 1;
  end loop;
  return v_total;
end
$$;

revoke execute on function public.importar_frota(jsonb) from public, anon;
grant execute on function public.importar_frota(jsonb) to authenticated;
