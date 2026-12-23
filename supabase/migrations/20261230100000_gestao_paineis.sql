-- Etapa 9a: painéis, prefeito, ociosos e antieconômicos.
-- Plano: docs/fases/etapa-9a-paineis.md. Prova: supabase/tests/gestao.test.sql.
-- Compatível com o app anterior: só acrescenta colunas, tabelas e funções e afrouxa um check.

-- O prefeito vale para a entidade toda. Ele não entra em app.unidades_permitidas: não lê as tabelas da frota
-- (elas têm CPF), só os agregados das funções abaixo.
alter table public.vinculos drop constraint vinculos_papel_sem_unidade;
alter table public.vinculos add constraint vinculos_papel_sem_unidade
  check (unidade_id is not null or papel in ('administrador', 'gestor_geral', 'controle_interno', 'posto', 'oficina', 'prefeito'));

-- Valor de mercado: base do alerta de antieconomicidade (manutenção no ano >= 30%).
alter table public.veiculos add column valor_mercado numeric(12, 2) check (valor_mercado > 0);
grant insert (valor_mercado), update (valor_mercado) on public.veiculos to authenticated;

-- Histórico do Portal da Transparência; a situação atual é a última linha. Sem linha, desligado.
create table public.portal_decisoes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  ligado boolean not null,
  motivo text not null check (length(trim(motivo)) between 3 and 120),
  decidido_em timestamptz not null default clock_timestamp(),
  decidido_por uuid default auth.uid()
);
create index portal_decisoes_entidade_idx on public.portal_decisoes (entidade_id, decidido_em desc);

create table public.decisoes_destino (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  destino text not null check (destino in ('remanejar', 'devolver', 'leiloar', 'reserva')),
  justificativa text not null check (length(trim(justificativa)) between 15 and 300),
  decidido_em timestamptz not null default clock_timestamp(),
  decidido_por uuid default auth.uid(),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id)
);
create index decisoes_destino_veiculo_idx on public.decisoes_destino (veiculo_id, decidido_em desc);
create index decisoes_destino_entidade_idx on public.decisoes_destino (entidade_id);

-- Retrato do mês para o painel do prefeito: as conferências do SIM rodam no app, com dado que ele não lê.
-- É cópia derivada (refeita a cada abertura do Início), por isso fica fora da trilha de auditoria.
create table public.resumos_sim (
  entidade_id uuid not null references public.entidades (id),
  referencia integer not null check (referencia between 202001 and 210012),
  tabelas_prontas integer not null check (tabelas_prontas between 0 and 7),
  correcoes integer not null check (correcoes >= 0),
  alertas jsonb not null default '[]' check (jsonb_typeof(alertas) = 'array' and jsonb_array_length(alertas) <= 20
    and pg_column_size(alertas) <= 8000),
  total_graves integer not null default 0 check (total_graves >= 0),
  conferido_em timestamptz not null default now(),
  primary key (entidade_id, referencia)
);

create trigger auditar after insert on public.portal_decisoes for each row execute function app.auditar_sem();
create trigger auditar after insert on public.decisoes_destino for each row execute function app.auditar_sem();

create function public.definir_portal(p_ligado boolean, p_motivo text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('prefeito'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_ligado is null or p_motivo is null or length(trim(p_motivo)) not between 3 and 120 then
    raise exception 'Escreva o motivo (de 3 a 120 letras).' using errcode = 'P0001';
  end if;
  if p_ligado = coalesce((select d.ligado from public.portal_decisoes d where d.entidade_id = v_entidade
                          order by d.decidido_em desc limit 1), false) then
    raise exception 'O portal já está assim.' using errcode = 'P0001';
  end if;
  insert into public.portal_decisoes (entidade_id, ligado, motivo) values (v_entidade, p_ligado, trim(p_motivo))
  returning id into v_id;
  return v_id;
end
$$;

create function public.registrar_destino(p_veiculo uuid, p_destino text, p_justificativa text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false)
     or not exists (select 1 from public.veiculos v where v.id = p_veiculo and v.entidade_id = v_entidade) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_destino is null or p_destino not in ('remanejar', 'devolver', 'leiloar', 'reserva') then
    raise exception 'Escolha o destino.' using errcode = 'P0001';
  end if;
  if p_justificativa is null or length(trim(p_justificativa)) not between 15 and 300 then
    raise exception 'Escreva de 15 a 300 letras.' using errcode = 'P0001';
  end if;
  insert into public.decisoes_destino (entidade_id, veiculo_id, destino, justificativa)
  values (v_entidade, p_veiculo, p_destino, trim(p_justificativa))
  returning id into v_id;
  return v_id;
end
$$;

create function public.registrar_conferencia(p_referencia integer, p_prontas integer, p_correcoes integer,
  p_alertas jsonb, p_total_graves integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral', 'controle_interno'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  -- Só placa, título e secretaria: nada de nome de pessoa chega ao painel.
  insert into public.resumos_sim (entidade_id, referencia, tabelas_prontas, correcoes, alertas, total_graves)
  values (v_entidade, p_referencia, p_prontas, p_correcoes,
    coalesce((select jsonb_agg(jsonb_build_object('placa', left(a ->> 'placa', 40), 'titulo', left(a ->> 'titulo', 80),
      'secretaria', left(a ->> 'secretaria', 120))) from jsonb_array_elements(p_alertas) a), '[]'::jsonb),
    p_total_graves)
  on conflict (entidade_id, referencia) do update set tabelas_prontas = excluded.tabelas_prontas,
    correcoes = excluded.correcoes, alertas = excluded.alertas, total_graves = excluded.total_graves, conferido_em = now();
end
$$;

-- Situação do envio do mês: o fechamento e o último retrato.
create function public.painel_sim(p_referencia integer)
returns table (situacao text, tabelas_prontas integer, correcoes integer, alertas jsonb, total_graves integer, conferido_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if app.entidade_atual() is null or not coalesce(app.tem_papel('gestor_geral', 'controle_interno', 'prefeito'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return query
    select f.situacao, r.tabelas_prontas, r.correcoes, r.alertas, r.total_graves, r.conferido_em
    from (select app.entidade_atual() as e) q
    left join public.fechamentos f on f.entidade_id = q.e and f.referencia = p_referencia and f.situacao <> 'reaberto'
    left join public.resumos_sim r on r.entidade_id = q.e and r.referencia = p_referencia;
end
$$;

-- Uma linha por veículo com o custo e o uso do período. Sem dado de pessoa.
-- Locação: por mês inteiro do período; por hora (forma 6) não entra, não há horas rodadas no mês.
create function public.custos_veiculos(p_de date, p_ate date)
returns table (veiculo_id uuid, placa text, marca text, modelo text, secretaria text, situacao text, vinculacao text,
  combustivel numeric, manutencao numeric, locacao numeric, km integer, ultimo_uso date, manutencao_ano numeric, valor_mercado numeric)
language plpgsql stable security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral', 'controle_interno', 'prefeito'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_de is null or p_ate is null or p_ate < p_de or p_ate - p_de > 1100 then
    raise exception 'Período inválido.' using errcode = 'P0001';
  end if;
  return query
  with abast as (
    select a.veiculo_id as v, sum(a.valor_total) filter (where a.data between p_de and p_ate) as valor, max(a.data) as ultimo
    from public.abastecimentos a where a.entidade_id = v_entidade and a.cancelado_em is null group by 1
  ), manut as (
    select o.veiculo_id as v, sum(o.valor_total) filter (where o.data between p_de and p_ate) as valor,
      sum(o.valor_total) filter (where o.data between date_trunc('year', p_ate)::date and p_ate) as no_ano, max(o.data) as ultimo
    from public.os_veiculos o where o.entidade_id = v_entidade and o.cancelado_em is null group by 1
  ), leitura as (
    select x.v, x.d, x.km from (
      select a.veiculo_id as v, a.data as d, a.odometro as km from public.abastecimentos a
        where a.entidade_id = v_entidade and a.cancelado_em is null
      union all select l.veiculo_id, l.data, l.odometro from public.leituras l where l.entidade_id = v_entidade
      union all select t.veiculo_id, (t.saida_em at time zone 'America/Fortaleza')::date, t.odometro_saida
        from public.viagens t where t.entidade_id = v_entidade
      union all select t.veiculo_id, (t.retorno_em at time zone 'America/Fortaleza')::date, t.odometro_retorno
        from public.viagens t where t.entidade_id = v_entidade and t.retorno_em is not null
    ) x
  ), rodado as (
    select l.v, max(l.km) filter (where l.d between p_de and p_ate) - min(l.km) filter (where l.d between p_de and p_ate) as km from leitura l group by 1
  ), viagem as (
    select t.veiculo_id as v, max((coalesce(t.retorno_em, t.saida_em) at time zone 'America/Fortaleza')::date) as ultimo
    from public.viagens t where t.entidade_id = v_entidade group by 1
  ), rodado_total as (
    select r.v, coalesce(r.km, 0) as km from rodado r
  ), aluguel as (
    select l.veiculo_id as v, sum(case l.forma_cobranca
        when '1' then l.custo_unitario * coalesce(rt.km, 0)
        when '2' then l.custo_unitario * m.meses
        when '3' then l.custo_unitario * 2 * m.meses
        when '4' then round(l.custo_unitario * m.dias / 7, 2)
        when '5' then l.custo_unitario * m.dias
        else 0 end) as valor
    from public.locacoes l
    left join rodado_total rt on rt.v = l.veiculo_id
    cross join lateral (
      -- dias do período dentro do contrato; meses = dias / 30,4375, com 2 casas
      select greatest(least(p_ate, coalesce(l.fim, p_ate)) - greatest(p_de, l.data_contrato) + 1, 0) as dias,
        case when greatest(p_de, l.data_contrato) = date_trunc('month', greatest(p_de, l.data_contrato))::date
              and least(p_ate, coalesce(l.fim, p_ate)) = (date_trunc('month', least(p_ate, coalesce(l.fim, p_ate))) + interval '1 month - 1 day')::date
          then greatest(extract(year from age(least(p_ate, coalesce(l.fim, p_ate)) + 1, greatest(p_de, l.data_contrato))) * 12
                 + extract(month from age(least(p_ate, coalesce(l.fim, p_ate)) + 1, greatest(p_de, l.data_contrato))), 0)::numeric
          else round(greatest(least(p_ate, coalesce(l.fim, p_ate)) - greatest(p_de, l.data_contrato) + 1, 0) / 30.4375, 2) end as meses
    ) m
    where l.entidade_id = v_entidade group by 1
  )
  select s.id, s.placa, s.marca, s.modelo, s.uo_nome, s.situacao, s.vinculacao,
    coalesce(a.valor, 0), coalesce(mn.valor, 0), round(coalesce(al.valor, 0), 2), coalesce(r.km, 0),
    greatest(a.ultimo, mn.ultimo, vg.ultimo, ve.data_entrada), coalesce(mn.no_ano, 0), ve.valor_mercado
  from public.veiculos_situacao s
  join public.veiculos ve on ve.id = s.id
  left join abast a on a.v = s.id
  left join manut mn on mn.v = s.id
  left join rodado r on r.v = s.id
  left join viagem vg on vg.v = s.id
  left join aluguel al on al.v = s.id
  where s.entidade_id = v_entidade;
end
$$;

revoke execute on function public.definir_portal(boolean, text), public.registrar_destino(uuid, text, text),
  public.registrar_conferencia(integer, integer, integer, jsonb, integer), public.painel_sim(integer),
  public.custos_veiculos(date, date) from public, anon;
grant execute on function public.definir_portal(boolean, text), public.registrar_destino(uuid, text, text),
  public.registrar_conferencia(integer, integer, integer, jsonb, integer), public.painel_sim(integer),
  public.custos_veiculos(date, date) to authenticated;

alter table public.portal_decisoes enable row level security;
alter table public.decisoes_destino enable row level security;
alter table public.resumos_sim enable row level security;
grant select on public.portal_decisoes, public.decisoes_destino, public.resumos_sim to authenticated;
create policy portal_le on public.portal_decisoes for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('prefeito', 'administrador', 'gestor_geral', 'controle_interno')));
create policy destino_le on public.decisoes_destino for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('prefeito', 'gestor_geral', 'controle_interno')));
create policy resumos_le on public.resumos_sim for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral', 'controle_interno')));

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
           'presencas_posto', 'portal_decisoes', 'decisoes_destino']));
