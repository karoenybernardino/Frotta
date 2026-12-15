-- Etapa 4c: importação do relatório do cartão (administradora) para a 994.
-- Plano: docs/fases/etapa-4c-importacao-cartao.md. Prova: supabase/tests/importacao_cartao.test.sql.
-- Só acrescenta: uma tabela e uma função. Compatível com o app anterior.

-- Como cada administradora chama as colunas: o sistema lembra para o mês seguinte.
create table public.mapeamentos_cartao (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  fornecedor_id uuid not null,
  -- {"data": "DATA_TRANS", "placa": "PLACA", ...}: nome da coluna do arquivo para cada campo.
  colunas jsonb not null check (jsonb_typeof(colunas) = 'object' and pg_column_size(colunas) <= 2000),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (entidade_id, fornecedor_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id)
);
create index mapeamentos_cartao_fornecedor_idx on public.mapeamentos_cartao (fornecedor_id);
create trigger auditar after insert or update on public.mapeamentos_cartao for each row execute function app.auditar_sem();

alter table public.mapeamentos_cartao enable row level security;
grant select, insert (entidade_id, fornecedor_id, colunas), update (colunas) on public.mapeamentos_cartao to authenticated;
create policy mapeamentos_le on public.mapeamentos_cartao for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));
create policy mapeamentos_inclui on public.mapeamentos_cartao for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));
create policy mapeamentos_altera on public.mapeamentos_cartao for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));

-- Importa as linhas do cartão: cada uma passa pela mesma função do lançamento manual (as mesmas travas).
-- O que trava fica de fora e vem na lista; o resto entra. Com p_gravar falso, simula e desfaz tudo.
-- p_itens: [{"linha": 7, "veiculo_id": "...", "data": "2026-11-28", "hora": null, "odometro": 84120, "combustivel": "D",
--            "quantidade": 62.4, "preco": 6.59, "total": 411.22, "cpf": "...", "nome": "...", "alertas": []}]
create function public.importar_abastecimentos(p_itens jsonb, p_fornecedor uuid, p_gravar boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_i record;
  v_ok integer := 0;
  v_recusadas jsonb := '[]';
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false)
     or not coalesce(app.modulo_ativo('combustivel'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 6000 then
    raise exception 'O arquivo tem mais de 6.000 linhas. Divida em partes.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.fornecedores where id = p_fornecedor and entidade_id = v_entidade and tipo = 'administradora') then
    raise exception 'Escolha a administradora do cartão.' using errcode = 'P0001';
  end if;

  begin
    for v_i in
      select * from jsonb_to_recordset(p_itens) as x(linha integer, veiculo_id uuid, data date, hora time, odometro integer,
        combustivel text, quantidade numeric, preco numeric, total numeric, cpf text, nome text, alertas jsonb)
      order by x.data, x.hora nulls first, x.odometro, x.linha
    loop
      begin
        perform app.gravar_abastecimento(v_i.veiculo_id, v_i.data, v_i.hora, v_i.odometro, v_i.combustivel, '1',
          v_i.quantidade, v_i.preco, v_i.total, '2', p_fornecedor, v_i.cpf, v_i.nome, '',
          coalesce(array(select jsonb_array_elements_text(v_i.alertas)), '{}'), 'cartao');
        v_ok := v_ok + 1;
      exception when sqlstate 'P0001' then
        v_recusadas := v_recusadas || jsonb_build_object('linha', v_i.linha, 'motivo', sqlerrm);
      end;
    end loop;
    if not p_gravar then
      raise exception 'simulação' using errcode = 'P0099';
    end if;
  exception when sqlstate 'P0099' then
    null; -- desfaz o que a simulação gravou; as variáveis ficam
  end;
  return jsonb_build_object('aceitas', v_ok, 'recusadas', v_recusadas, 'gravado', p_gravar);
end
$$;

revoke execute on function public.importar_abastecimentos(jsonb, uuid, boolean) from public, anon;
grant execute on function public.importar_abastecimentos(jsonb, uuid, boolean) to authenticated;

alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao']));
