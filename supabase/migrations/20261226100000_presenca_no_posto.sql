-- Presença do motorista no posto (GPS pontual): o aparelho lê a posição uma vez, o banco compara com a do posto
-- e guarda SÓ a distância e o resultado. A latitude e a longitude do motorista não são gravadas (RIPD docs/lgpd/ripd-gps.md).
-- Raio de 500 m; a precisão do GPS é descontada da distância. Compatível com o app anterior: só acrescenta tabela e funções.

create table public.presencas_posto (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  fornecedor_id uuid not null,
  condutor_id uuid not null,
  situacao text not null check (situacao in ('dentro', 'fora', 'sem_posicao')),
  distancia_m integer check (distancia_m >= 0), -- vazio quando o motorista não deu a posição
  precisao_m integer check (precisao_m >= 0),
  registrada_em timestamptz not null default now(),
  unique (id, entidade_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id),
  check ((situacao = 'sem_posicao') = (distancia_m is null))
);
create index presencas_posto_entidade_idx on public.presencas_posto (entidade_id, registrada_em desc);
create index presencas_posto_fornecedor_idx on public.presencas_posto (fornecedor_id);
create index presencas_posto_condutor_idx on public.presencas_posto (condutor_id);
create trigger auditar after insert on public.presencas_posto for each row execute function app.auditar_sem();

create function app.presenca_imutavel() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Presença no posto não se altera nem se apaga.' using errcode = 'P0001';
end
$$;
create trigger imutavel before update or delete on public.presencas_posto for each row execute function app.presenca_imutavel();

-- Distância em metros entre dois pontos (haversine).
create function app.distancia_m(p_lat1 numeric, p_lng1 numeric, p_lat2 numeric, p_lng2 numeric) returns integer
language sql immutable set search_path = '' as $$
  select round(2 * 6371000 * asin(least(1, sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2)) * power(sin(radians(p_lng2 - p_lng1) / 2), 2)))))::integer
$$;

-- Registra a presença do próprio motorista. Sem latitude e longitude, registra "sem posição" (negou ou sem sinal).
create function public.registrar_presenca_posto(p_fornecedor uuid, p_latitude numeric, p_longitude numeric, p_precisao numeric)
returns table (situacao text, distancia_m integer)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual(); v_condutor uuid := app.meu_condutor();
  v_lat numeric; v_lng numeric; v_dist integer; v_prec integer; v_sit text;
  c_raio constant integer := 500;
begin
  if v_entidade is null or v_condutor is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select f.latitude, f.longitude into v_lat, v_lng from public.fornecedores f
  where f.id = p_fornecedor and f.entidade_id = v_entidade and f.tipo = 'posto';
  if not found then
    raise exception 'Escolha um posto da lista.' using errcode = 'P0001';
  end if;
  if (p_latitude is null) <> (p_longitude is null) or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'A posição do aparelho veio incompleta. Tente de novo.' using errcode = 'P0001';
  end if;
  if p_latitude is null then
    v_sit := 'sem_posicao';
  else
    if v_lat is null then
      raise exception 'Este posto ainda não tem localização cadastrada. Avise o gestor.' using errcode = 'P0001';
    end if;
    v_prec := least(coalesce(round(p_precisao), 0), 100000)::integer;
    v_dist := app.distancia_m(p_latitude, p_longitude, v_lat, v_lng);
    v_sit := case when v_dist - v_prec > c_raio then 'fora' else 'dentro' end;
  end if;
  insert into public.presencas_posto (entidade_id, fornecedor_id, condutor_id, situacao, distancia_m, precisao_m)
  values (v_entidade, p_fornecedor, v_condutor, v_sit, v_dist, v_prec);
  return query select v_sit, v_dist;
end
$$;

-- Os postos da entidade para o motorista escolher, e as presenças dele, sem abrir o cadastro de fornecedores.
create function public.postos_da_entidade() returns table (id uuid, nome text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.nome from public.fornecedores f
  where f.entidade_id = app.entidade_atual() and f.tipo = 'posto' and app.meu_condutor() is not null
  order by f.nome
$$;

create function public.minhas_presencas() returns table (id uuid, posto text, situacao text, distancia_m integer, registrada_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, f.nome, p.situacao, p.distancia_m, p.registrada_em
  from public.presencas_posto p join public.fornecedores f on f.id = p.fornecedor_id and f.entidade_id = p.entidade_id
  where p.entidade_id = app.entidade_atual() and p.condutor_id = app.meu_condutor()
  order by p.registrada_em desc limit 20
$$;

alter table public.presencas_posto enable row level security;
grant select on public.presencas_posto to authenticated;
create policy presencas_posto_le on public.presencas_posto for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('gestor_geral', 'controle_interno')) or condutor_id = (select app.meu_condutor())));

revoke execute on function app.presenca_imutavel(), app.distancia_m(numeric, numeric, numeric, numeric) from public, anon, authenticated;
revoke execute on function public.registrar_presenca_posto(uuid, numeric, numeric, numeric), public.postos_da_entidade(), public.minhas_presencas() from public, anon, authenticated;
grant execute on function public.registrar_presenca_posto(uuid, numeric, numeric, numeric), public.postos_da_entidade(), public.minhas_presencas() to authenticated;

-- A trilha do gestor: a lista inteira (a última migration a reescrever esta política tem de trazer todas).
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
           'presencas_posto']));
