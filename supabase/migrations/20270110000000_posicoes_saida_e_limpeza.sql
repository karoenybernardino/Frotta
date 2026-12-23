-- Correções da revisão jurídica, parte A (LGPD, arts. 6º, V, 15 e 16).
-- Compatível com o app anterior: mesmas assinaturas; só recusa mais e acrescenta tabela.

-- Celular compartilhado: posição de antes da saída é de outra viagem (ou outra pessoa). Recusa definitiva (P0001).
create or replace function public.enviar_posicao(p_chave uuid, p_latitude numeric, p_longitude numeric, p_precisao numeric, p_velocidade numeric,
  p_direcao numeric, p_registrada_em timestamptz) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_condutor uuid := app.meu_condutor(); v_viagem uuid; v_veiculo uuid; v_saida timestamptz;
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
  select v.id, v.veiculo_id, v.saida_em into v_viagem, v_veiculo, v_saida from public.viagens v
  where v.entidade_id = v_entidade and v.condutor_id = v_condutor and v.retorno_em is null
  order by v.saida_em desc limit 1;
  if v_viagem is null then
    raise exception 'Não há viagem sua em curso.' using errcode = 'P0001';
  end if;
  if p_registrada_em < v_saida then
    raise exception 'A posição é anterior à saída desta viagem.' using errcode = 'P0001';
  end if;
  insert into public.posicoes (entidade_id, viagem_id, veiculo_id, condutor_id, latitude, longitude, precisao_m, velocidade_kmh, direcao, registrada_em, chave)
  values (v_entidade, v_viagem, v_veiculo, v_condutor, p_latitude, p_longitude,
    case when p_precisao is not null then least(round(p_precisao), 100000)::integer end,
    case when p_velocidade is not null then least(round(p_velocidade), 400)::integer end, (round(p_direcao)::integer % 360), p_registrada_em, p_chave)
  on conflict (entidade_id, chave) do nothing;
end
$$;

-- Cada execução da limpeza de 90 dias: data, quantidade e resultado. Sem dado de pessoa; não é de entidade, só a equipe FROTTA lê.
create table public.limpezas_posicoes (
  id bigint generated always as identity primary key,
  executada_em timestamptz not null default now(),
  apagadas integer not null default 0 check (apagadas >= 0),
  ok boolean not null,
  codigo_erro text
);
create index limpezas_posicoes_em_idx on public.limpezas_posicoes (executada_em desc);
alter table public.limpezas_posicoes enable row level security;
grant select on public.limpezas_posicoes to authenticated;
create policy limpezas_posicoes_equipe on public.limpezas_posicoes for select to authenticated using ((select app.eh_equipe()));

create or replace function public.descartar_posicoes_antigas() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_n integer := 0;
begin
  begin
    delete from public.posicoes where registrada_em < now() - interval '90 days';
    get diagnostics v_n = row_count;
    insert into public.limpezas_posicoes (apagadas, ok) values (v_n, true);
  exception when others then
    insert into public.limpezas_posicoes (ok, codigo_erro) values (false, sqlstate);
    return null;
  end;
  return v_n;
end
$$;

-- Agenda diária (03h15 UTC). O mesmo nome do agendamento manual antigo: cron.schedule atualiza em vez de duplicar.
-- Sem pg_cron (banco de teste), a migration segue e o painel da equipe acusa que a limpeza não rodou.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('descartar-posicoes', '15 3 * * *', 'select public.descartar_posicoes_antigas()');
exception when others then
  raise warning 'pg_cron indisponível (%): limpeza de posições não agendada', sqlstate;
end
$$;
