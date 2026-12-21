-- Correção: least(null, 400) devolve 400 no Postgres. Celular sem velocidade gravava 400 km/h (e precisão sem valor, 100 km),
-- e o veículo parado aparecia andando. Mesma função e mesmas permissões; só muda o tratamento do vazio.
create or replace function public.enviar_posicao(p_chave uuid, p_latitude numeric, p_longitude numeric, p_precisao numeric, p_velocidade numeric,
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
    case when p_precisao is not null then least(round(p_precisao), 100000)::integer end,
    case when p_velocidade is not null then least(round(p_velocidade), 400)::integer end, (round(p_direcao)::integer % 360), p_registrada_em, p_chave)
  on conflict (entidade_id, chave) do nothing;
end
$$;
