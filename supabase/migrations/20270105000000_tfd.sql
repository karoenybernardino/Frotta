-- Etapa 10c: viagens de tratamento fora do domicílio (T73).
-- Plano: docs/fases/etapa-10c-tfd.md. Prova: supabase/tests/tfd.test.sql.
-- Dado de saúde: sem revisão jurídica, não usar com pacientes reais.

create table public.viagens_tfd (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  unidade_id uuid not null,
  veiculo_id uuid not null,
  data date not null,
  hora time not null,
  destino text not null check (length(trim(destino)) between 3 and 80),
  unidade_saude text not null check (length(trim(unidade_saude)) between 3 and 80),
  pacientes integer not null check (pacientes between 1 and 99),
  acompanhantes integer not null check (acompanhantes between 0 and 99),
  cancelado_em timestamptz,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (unidade_id, entidade_id) references public.unidades (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id)
);
create unique index viagens_tfd_veiculo on public.viagens_tfd (veiculo_id, data, hora) where cancelado_em is null;
create index viagens_tfd_data on public.viagens_tfd (entidade_id, data);

-- Só o código interno da Secretaria: CPF e cartão SUS não cabem.
create table public.tfd_pacientes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  viagem_id uuid not null,
  codigo text not null check (codigo ~ '^[A-Z0-9-]{1,10}$'),
  unique (viagem_id, codigo),
  foreign key (viagem_id, entidade_id) references public.viagens_tfd (id, entidade_id)
);

-- app.cuida_do_escolar (10b): mesmo módulo (escolar e pacientes) e mesma regra de unidade.
create function public.agendar_tfd(
  p_unidade uuid, p_veiculo uuid, p_data date, p_hora time, p_destino text, p_unidade_saude text,
  p_codigos text[], p_acompanhantes integer
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_codigos text[] := array(select distinct upper(trim(x)) from unnest(p_codigos) x where trim(x) <> '');
  v_lugares integer;
  v_id uuid;
begin
  if v_entidade is null or not app.cuida_do_escolar(p_unidade) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_data is null or p_data < app.hoje() then
    raise exception 'A data já passou.' using errcode = 'P0001';
  end if;
  if cardinality(v_codigos) = 0 then
    raise exception 'Informe o código de pelo menos um paciente.' using errcode = 'P0001';
  end if;
  select v.lugares into v_lugares from public.veiculos v where v.id = p_veiculo and v.entidade_id = v_entidade
    and not exists (select 1 from public.veiculos_situacao s where s.id = v.id and s.situacao in ('5', '6', '7'));
  if v_lugares is null then
    raise exception 'Escolha um veículo da frota com os lugares informados no cadastro.' using errcode = 'P0001';
  end if;
  if cardinality(v_codigos) + p_acompanhantes > v_lugares - 1 then
    raise exception 'Passageiros demais: o veículo tem % lugares e um é do motorista.', v_lugares using errcode = 'P0001';
  end if;
  begin
    insert into public.viagens_tfd (entidade_id, unidade_id, veiculo_id, data, hora, destino, unidade_saude, pacientes, acompanhantes)
    values (v_entidade, p_unidade, p_veiculo, p_data, p_hora, trim(p_destino), trim(p_unidade_saude), cardinality(v_codigos), p_acompanhantes)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Este veículo já tem viagem nesta data e hora.' using errcode = 'P0001';
  end;
  insert into public.tfd_pacientes (entidade_id, viagem_id, codigo) select v_entidade, v_id, c from unnest(v_codigos) c;
  return v_id;
end
$$;

create function public.cancelar_tfd(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.viagens_tfd set cancelado_em = now()
  where id = p_id and entidade_id = app.entidade_atual() and cancelado_em is null and app.cuida_do_escolar(unidade_id);
  if not found then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  delete from public.tfd_pacientes where viagem_id = p_id;
end
$$;

revoke execute on function public.agendar_tfd(uuid, uuid, date, time, text, text, text[], integer), public.cancelar_tfd(uuid) from public, anon;
grant execute on function public.agendar_tfd(uuid, uuid, date, time, text, text, text[], integer), public.cancelar_tfd(uuid) to authenticated;

alter table public.viagens_tfd enable row level security;
alter table public.tfd_pacientes enable row level security;
grant select on public.viagens_tfd, public.tfd_pacientes to authenticated;

create policy tfd_le on public.viagens_tfd for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.modulo_ativo('escolar_pacientes'))
         and ((select app.tem_papel('gestor_geral', 'controle_interno')) or app.decide_na_unidade(unidade_id)));
create policy tfd_pacientes_le on public.tfd_pacientes for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and exists (select 1 from public.viagens_tfd v where v.id = viagem_id and app.cuida_do_escolar(v.unidade_id)));

create trigger auditar after insert or update on public.viagens_tfd for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.tfd_pacientes for each row execute function app.auditar_sem('codigo');

alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos', 'fechamentos', 'pacotes_sim', 'correcoes_sim',
           'alertas_tratados',
           'condutores', 'transferencias', 'solicitacoes', 'agendamentos', 'viagens',
           'pedidos', 'pedido_movimentos', 'assinaturas',
           'chamados', 'chamado_mensagens', 'comunicado_leituras',
           -- 8b
           'acessos_fornecedor', 'entidade_regras', 'requisicoes', 'cotas', 'notas_posto', 'pedidos_servico', 'cotacoes_servico',
           -- 8d
           'planos_preventivos', 'pneus', 'substituicoes', 'tanques', 'movimentos_tanque',
           -- 8c
           'ocorrencias',
           -- 8h
           'presencas_posto', 'portal_decisoes', 'decisoes_destino'
           -- 9b
           ,'multas', 'vencimentos', 'sinistros', 'sinistro_orcamentos', 'despesas', 'pecas', 'movimentos_peca', 'processos_baixa',
           -- 10b
           'rotas_escolares', 'alunos_rota',
           -- 10c
           'viagens_tfd', 'tfd_pacientes']));
