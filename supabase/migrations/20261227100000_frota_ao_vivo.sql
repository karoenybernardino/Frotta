-- Frota ao vivo (T37, decisão 0008): o celular do motorista, da prefeitura, envia a posição só durante a viagem.
-- Compatível com o app anterior: só acrescenta tabela e funções. A posição NÃO entra na trilha de auditoria (volume alto e já é registro de
-- sistema, sem edição: ninguém altera nem apaga, só o descarte automático depois de 90 dias).

create table public.posicoes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  viagem_id uuid not null,
  veiculo_id uuid not null,
  condutor_id uuid not null,
  latitude numeric(9, 6) not null check (latitude between -90 and 90),
  longitude numeric(9, 6) not null check (longitude between -180 and 180),
  precisao_m integer check (precisao_m >= 0),
  velocidade_kmh integer check (velocidade_kmh between 0 and 400),
  direcao integer check (direcao between 0 and 359),
  registrada_em timestamptz not null, -- hora do aparelho
  recebida_em timestamptz not null default now(),
  chave uuid not null, -- gerada no aparelho: reenviar a mesma posição não duplica
  unique (entidade_id, chave),
  foreign key (viagem_id, entidade_id) references public.viagens (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id)
);
create index posicoes_viagem_idx on public.posicoes (viagem_id, registrada_em);
create index posicoes_veiculo_idx on public.posicoes (veiculo_id, registrada_em desc);
create index posicoes_entidade_idx on public.posicoes (entidade_id, registrada_em desc);

-- Quem vê a posição de um veículo: gestor e controle interno, e o responsável pelo transporte da unidade dele.
create function app.pode_ver_posicao(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.entidade_atual() is not null
    and (app.tem_papel('gestor_geral', 'controle_interno') or (app.tem_papel('responsavel_transporte') and app.veiculo_na_minha_unidade(p_veiculo)))
$$;

-- O motorista envia a posição da viagem em curso dele. Sem viagem aberta, recusa: a coleta acaba no retorno.
create function public.enviar_posicao(p_chave uuid, p_latitude numeric, p_longitude numeric, p_precisao numeric, p_velocidade numeric,
  p_direcao numeric, p_registrada_em timestamptz) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_condutor uuid := app.meu_condutor(); v_viagem uuid; v_veiculo uuid;
begin
  if v_entidade is null or v_condutor is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_latitude is null or p_longitude is null or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'A posição do aparelho não é válida.' using errcode = 'P0001';
  end if;
  if p_registrada_em is null or p_registrada_em > now() + interval '5 minutes' or p_registrada_em < now() - interval '1 hour' then
    raise exception 'A hora do aparelho não confere com a do sistema. Confira a data do aparelho.' using errcode = 'P0001';
  end if;
  select v.id, v.veiculo_id into v_viagem, v_veiculo from public.viagens v
  where v.entidade_id = v_entidade and v.condutor_id = v_condutor and v.retorno_em is null
  order by v.saida_em desc limit 1;
  if v_viagem is null then
    raise exception 'Não há viagem sua em curso.' using errcode = 'P0001';
  end if;
  insert into public.posicoes (entidade_id, viagem_id, veiculo_id, condutor_id, latitude, longitude, precisao_m, velocidade_kmh, direcao, registrada_em, chave)
  values (v_entidade, v_viagem, v_veiculo, v_condutor, p_latitude, p_longitude,
    least(round(p_precisao), 100000)::integer, least(round(p_velocidade), 400)::integer, (round(p_direcao)::integer % 360), p_registrada_em, p_chave)
  on conflict (entidade_id, chave) do nothing;
end
$$;

-- Veículos em viagem agora, com a última posição, a situação e os km do dia pelo GPS.
create function public.frota_ao_vivo() returns table (viagem_id uuid, veiculo_id uuid, veiculo text, motorista text, saida_em timestamptz,
  latitude numeric, longitude numeric, velocidade_kmh integer, direcao integer, posicao_em timestamptz, situacao text, km_hoje numeric)
language sql stable security definer set search_path = '' as $$
  select v.id, v.veiculo_id, app.rotulo_veiculo(v.veiculo_id), c.nome, v.saida_em, u.latitude, u.longitude, u.velocidade_kmh, u.direcao, u.registrada_em,
    case when u.registrada_em is null or u.registrada_em < now() - interval '5 minutes' then 'sem_sinal'
         when coalesce(u.velocidade_kmh, 0) >= 3 then 'andando' else 'parado' end,
    coalesce(k.km, 0)
  from public.viagens v
  join public.condutores c on c.id = v.condutor_id and c.entidade_id = v.entidade_id
  left join lateral (select p.latitude, p.longitude, p.velocidade_kmh, p.direcao, p.registrada_em from public.posicoes p
                     where p.viagem_id = v.id order by p.registrada_em desc limit 1) u on true
  left join lateral (select round(sum(app.distancia_m(h.la, h.lo, h.latitude, h.longitude)) / 1000.0, 1) as km
                     from (select p.latitude, p.longitude, lag(p.latitude) over w as la, lag(p.longitude) over w as lo
                           from public.posicoes p
                           where p.viagem_id = v.id and p.registrada_em >= (app.hoje())::timestamp at time zone 'America/Fortaleza'
                           window w as (order by p.registrada_em)) h
                     where h.la is not null) k on true
  where v.entidade_id = app.entidade_atual() and v.retorno_em is null and app.pode_ver_posicao(v.veiculo_id)
  order by 3
$$;

-- O rastro de hoje de um veículo.
create function public.rastro_do_dia(p_veiculo uuid) returns table (latitude numeric, longitude numeric, registrada_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.latitude, p.longitude, p.registrada_em from public.posicoes p
  where p.entidade_id = app.entidade_atual() and p.veiculo_id = p_veiculo and app.pode_ver_posicao(p_veiculo)
    and p.registrada_em >= (app.hoje())::timestamp at time zone 'America/Fortaleza'
  order by p.registrada_em limit 2000
$$;

-- Consumo do mês por veículo: km pelo GPS e pelo hodômetro das viagens, litros lançados e média dos últimos 6 meses.
-- km/l usa o GPS e, sem GPS no mês, o hodômetro.
create function public.consumo_do_mes() returns table (veiculo_id uuid, veiculo text, km_gps numeric, km_hodometro integer, litros numeric,
  km_por_litro numeric, media_6m numeric)
language sql stable security definer set search_path = '' as $$
  with ini as (select date_trunc('month', app.hoje()::timestamp)::date as d),
  gps as (
    select h.veiculo_id, round(sum(app.distancia_m(h.la, h.lo, h.latitude, h.longitude)) / 1000.0, 1) as km
    from (select p.veiculo_id, p.latitude, p.longitude, lag(p.latitude) over w as la, lag(p.longitude) over w as lo
          from public.posicoes p
          where p.entidade_id = app.entidade_atual() and p.registrada_em >= (select d from ini)::timestamp at time zone 'America/Fortaleza'
          window w as (partition by p.viagem_id order by p.registrada_em)) h
    where h.la is not null group by 1),
  hod as (
    select v.veiculo_id, sum(v.odometro_retorno - v.odometro_saida)::integer as km from public.viagens v
    where v.entidade_id = app.entidade_atual() and v.retorno_em >= (select d from ini)::timestamp at time zone 'America/Fortaleza' group by 1),
  lit as (
    select a.veiculo_id, sum(a.quantidade) as l from public.abastecimentos a
    where a.entidade_id = app.entidade_atual() and a.cancelado_em is null and a.unidade_medida = '1' and a.data >= (select d from ini) group by 1),
  hod6 as (
    select v.veiculo_id, sum(v.odometro_retorno - v.odometro_saida) as km from public.viagens v
    where v.entidade_id = app.entidade_atual() and v.retorno_em >= (app.hoje() - 180)::timestamp at time zone 'America/Fortaleza' group by 1),
  lit6 as (
    select a.veiculo_id, sum(a.quantidade) as l from public.abastecimentos a
    where a.entidade_id = app.entidade_atual() and a.cancelado_em is null and a.unidade_medida = '1' and a.data >= app.hoje() - 180 group by 1)
  select ve.id, app.rotulo_veiculo(ve.id), g.km, h.km, l.l,
    case when l.l > 0 then round(coalesce(g.km, h.km::numeric) / l.l, 2) end,
    case when l6.l > 0 then round(h6.km / l6.l, 2) end
  from public.veiculos ve
  left join gps g on g.veiculo_id = ve.id
  left join hod h on h.veiculo_id = ve.id
  left join lit l on l.veiculo_id = ve.id
  left join hod6 h6 on h6.veiculo_id = ve.id
  left join lit6 l6 on l6.veiculo_id = ve.id
  where ve.entidade_id = app.entidade_atual() and app.pode_ver_posicao(ve.id) and (g.km is not null or h.km is not null or l.l is not null)
  order by 2
$$;

-- Descarte: posição bruta fica 90 dias. Agendar no Supabase (pg_cron) está em docs/fases/etapa-8h-ajustes.md. Só o serviço executa.
create function public.descartar_posicoes_antigas() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_n integer;
begin
  delete from public.posicoes where registrada_em < now() - interval '90 days';
  get diagnostics v_n = row_count;
  return v_n;
end
$$;

alter table public.posicoes enable row level security;
grant select on public.posicoes to authenticated;
create policy posicoes_le on public.posicoes for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_posicao(veiculo_id));

revoke execute on function app.pode_ver_posicao(uuid) from public, anon;
grant execute on function app.pode_ver_posicao(uuid) to authenticated;
revoke execute on function public.enviar_posicao(uuid, numeric, numeric, numeric, numeric, numeric, timestamptz), public.frota_ao_vivo(),
  public.rastro_do_dia(uuid), public.consumo_do_mes(), public.descartar_posicoes_antigas() from public, anon, authenticated;
grant execute on function public.enviar_posicao(uuid, numeric, numeric, numeric, numeric, numeric, timestamptz), public.frota_ao_vivo(),
  public.rastro_do_dia(uuid), public.consumo_do_mes() to authenticated;
grant execute on function public.descartar_posicoes_antigas() to service_role;
