-- Etapa 4a: abastecimento (SIM 994) com as travas no banco.
-- Plano: docs/fases/etapa-4a-lancamento-travas.md. Prova: supabase/tests/abastecimento.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta (tabela, funções, um valor novo de tipo de fornecedor).

-- Administradora de cartão: no cartão combustível, ela é o fornecedor da 994.
alter table public.fornecedores drop constraint fornecedores_tipo_check;
alter table public.fornecedores add constraint fornecedores_tipo_check
  check (tipo in ('posto', 'oficina', 'locadora', 'administradora'));

create function app.cpf_valido(p text) returns boolean
language sql immutable set search_path = '' as $$
  select case when p ~ '^[0-9]{11}$' and p !~ '^(.)\1{10}$' then
    substr(p, 10, 1)::int = (select ((sum(substr(p, i, 1)::int * (11 - i)) * 10) % 11) % 10 from generate_series(1, 9) i)
    and substr(p, 11, 1)::int = (select ((sum(substr(p, i, 1)::int * (12 - i)) * 10) % 11) % 10 from generate_series(1, 10) i)
  else false end
$$;

create table public.abastecimentos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  veiculo_id uuid not null,
  destinacao_id uuid not null,
  fornecedor_id uuid not null,
  data date not null,
  hora time,
  odometro integer not null check (odometro between 0 and 999999),
  combustivel text not null check (combustivel ~ '^[GEDNL]$'),
  unidade_medida text not null check (unidade_medida in ('1', '2', '3')), -- 1 litro, 2 m³, 3 kWh
  quantidade numeric(10, 3) not null check (quantidade > 0),
  preco_unitario numeric(10, 2) not null check (preco_unitario > 0),
  valor_total numeric(10, 2) not null check (valor_total > 0),
  tipo_pagamento text not null check (tipo_pagamento in ('1', '2', '3', '4')),
  cpf_responsavel text not null check (app.cpf_valido(cpf_responsavel)),
  nome_responsavel text not null check (length(trim(nome_responsavel)) between 2 and 60),
  empenho text not null default '' check (length(empenho) <= 20),
  origem text not null default 'manual' check (origem in ('manual', 'cartao')),
  alertas text[] not null default '{}',
  referencia integer not null check (referencia between 202001 and 210012), -- mês da remessa
  ja_no_sim boolean not null default false,
  cancelado_em timestamptz,
  cancelado_por uuid,
  motivo_cancelamento text check (length(trim(motivo_cancelamento)) between 10 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (destinacao_id, entidade_id) references public.destinacoes (id, entidade_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id),
  check ((cancelado_em is null) = (motivo_cancelamento is null))
);
-- Segunda cerca da trava do SIM: mesmo veículo, dia e hodômetro (a primeira é o bloqueio da função).
create unique index abastecimentos_dia_hodometro on public.abastecimentos (veiculo_id, data, odometro)
  where cancelado_em is null;
create index abastecimentos_veiculo_idx on public.abastecimentos (veiculo_id, data);
create index abastecimentos_entidade_idx on public.abastecimentos (entidade_id, data);
create index abastecimentos_destinacao_idx on public.abastecimentos (destinacao_id);
create index abastecimentos_fornecedor_idx on public.abastecimentos (fornecedor_id);

create trigger auditar after insert or update on public.abastecimentos for each row
  execute function app.auditar_sem('cpf_responsavel', 'nome_responsavel');

-- Maior hodômetro já registrado até o dia, agora com os abastecimentos.
create or replace function app.ultima_leitura(p_veiculo uuid, p_ate date) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(
    (select v.odometro from public.veiculos v where v.id = p_veiculo),
    (select max(l.odometro) from public.leituras l where l.veiculo_id = p_veiculo and l.data <= p_ate),
    (select max(d.odometro) from public.destinacoes d where d.veiculo_id = p_veiculo and d.data_inclusao <= p_ate),
    (select max(b.odometro) from public.baixas b where b.veiculo_id = p_veiculo and b.data <= p_ate),
    (select max(a.odometro) from public.abastecimentos a
      where a.veiculo_id = p_veiculo and a.data <= p_ate and a.cancelado_em is null))
$$;

-- Menor hodômetro registrado depois do dia: a leitura nova não pode passar dele.
create function app.menor_leitura_depois(p_veiculo uuid, p_data date) returns integer
language sql stable security definer set search_path = '' as $$
  select least(
    (select min(l.odometro) from public.leituras l where l.veiculo_id = p_veiculo and l.data > p_data),
    (select min(d.odometro) from public.destinacoes d where d.veiculo_id = p_veiculo and d.data_inclusao > p_data),
    (select min(b.odometro) from public.baixas b where b.veiculo_id = p_veiculo and b.data > p_data),
    (select min(a.odometro) from public.abastecimentos a
      where a.veiculo_id = p_veiculo and a.data > p_data and a.cancelado_em is null))
$$;

-- Grava um abastecimento. Só as funções públicas abaixo (e a importação do cartão) chamam.
-- Trava a linha do veículo antes de ler o hodômetro: dois lançamentos do mesmo veículo esperam um pelo outro.
create function app.gravar_abastecimento(
  p_veiculo uuid, p_data date, p_hora time, p_odometro integer, p_combustivel text, p_unidade text,
  p_quantidade numeric, p_preco numeric, p_total numeric, p_pagamento text, p_fornecedor uuid,
  p_cpf text, p_nome text, p_empenho text, p_alertas text[], p_origem text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_v public.veiculos;
  v_destinacao uuid;
  v_tipo_fornecedor text;
  v_ultima integer;
  v_depois integer;
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('combustivel'), false) then
    raise exception 'módulo desligado' using errcode = '42501';
  end if;
  select * into v_v from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  -- Só o gestor geral lança: o responsável da secretaria não lê fornecedores. Ele entra com a autorização (etapa 8b).
  if v_v.id is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  if p_data is null or p_data > (now() at time zone 'America/Fortaleza')::date then
    raise exception 'A data do abastecimento não pode ser depois de hoje.' using errcode = 'P0001';
  end if;

  -- Destinação ativa na data, do mesmo ano (a 994 repete órgão e unidade da 992).
  select d.id into v_destinacao from public.destinacoes d
  where d.veiculo_id = p_veiculo and d.exercicio = extract(year from p_data)
    and d.data_inclusao <= p_data
    and not exists (select 1 from public.baixas b where b.destinacao_id = d.id and b.data < p_data)
  order by d.data_inclusao desc, d.criado_em desc limit 1;
  if v_destinacao is null then
    raise exception 'O veículo não tem destinação ativa nesta data. Lance a destinação, ou a virada do ano, antes.'
      using errcode = 'P0001';
  end if;

  if not (case v_v.combustivel
      when 'F' then p_combustivel in ('G', 'E')
      when 'N' then p_combustivel in ('G', 'N')
      when 'T' then p_combustivel in ('E', 'N')
      when 'H' then p_combustivel in ('G', 'E', 'L')
      else p_combustivel = v_v.combustivel end) then
    raise exception 'O combustível é diferente do cadastrado para este veículo.' using errcode = 'P0001';
  end if;

  if p_unidade = '1' and v_v.capacidade_tanque is not null and p_quantidade > v_v.capacidade_tanque then
    raise exception 'Acima da capacidade do tanque (% L).', v_v.capacidade_tanque using errcode = 'P0001';
  end if;

  select tipo into v_tipo_fornecedor from public.fornecedores where id = p_fornecedor and entidade_id = v_entidade;
  if v_tipo_fornecedor is null
     or (p_pagamento = '2' and v_tipo_fornecedor <> 'administradora')
     or (p_pagamento in ('1', '4') and v_tipo_fornecedor <> 'posto')
     or (p_pagamento = '3' and v_tipo_fornecedor not in ('posto', 'administradora')) then
    raise exception 'O fornecedor não serve para esta forma de pagamento. No cartão combustível é a administradora do cartão.'
      using errcode = 'P0001';
  end if;

  if exists (select 1 from public.abastecimentos a
             where a.veiculo_id = p_veiculo and a.data = p_data and a.odometro = p_odometro and a.cancelado_em is null) then
    raise exception 'Já existe abastecimento deste veículo neste dia com este hodômetro.' using errcode = 'P0001';
  end if;
  v_ultima := app.ultima_leitura(p_veiculo, p_data);
  if p_odometro < v_ultima then
    raise exception 'O hodômetro não pode ser menor que a última leitura (% km).', v_ultima using errcode = 'P0001';
  end if;
  v_depois := app.menor_leitura_depois(p_veiculo, p_data);
  if v_depois is not null and p_odometro > v_depois then
    raise exception 'Há leitura mais nova com hodômetro menor (% km). Confira o painel.', v_depois using errcode = 'P0001';
  end if;

  if not app.cpf_valido(p_cpf) then
    raise exception 'O CPF do servidor não é válido.' using errcode = 'P0001';
  end if;

  begin
    insert into public.abastecimentos (entidade_id, veiculo_id, destinacao_id, fornecedor_id, data, hora, odometro,
      combustivel, unidade_medida, quantidade, preco_unitario, valor_total, tipo_pagamento, cpf_responsavel,
      nome_responsavel, empenho, origem, alertas, referencia)
    values (v_entidade, p_veiculo, v_destinacao, p_fornecedor, p_data, p_hora, p_odometro,
      p_combustivel, p_unidade, p_quantidade, p_preco, p_total, p_pagamento, p_cpf,
      p_nome, coalesce(p_empenho, ''), p_origem, coalesce(p_alertas, '{}'), to_char(p_data, 'YYYYMM')::integer)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Já existe abastecimento deste veículo neste dia com este hodômetro.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

create function public.lancar_abastecimento(
  p_veiculo uuid, p_data date, p_hora time, p_odometro integer, p_combustivel text, p_unidade text,
  p_quantidade numeric, p_preco numeric, p_total numeric, p_pagamento text, p_fornecedor uuid,
  p_cpf text, p_nome text, p_empenho text, p_alertas text[]
) returns uuid
language sql volatile security definer set search_path = '' as $$
  select app.gravar_abastecimento(p_veiculo, p_data, p_hora, p_odometro, p_combustivel, p_unidade, p_quantidade,
    p_preco, p_total, p_pagamento, p_fornecedor, p_cpf, p_nome, p_empenho, p_alertas, 'manual')
$$;

-- Cancelar não apaga: o lançamento sai das contas e fica na trilha. Só o gestor geral, e só antes do SIM.
create function public.cancelar_abastecimento(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_a public.abastecimentos;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_a from public.abastecimentos where id = p_id and entidade_id = v_entidade;
  if v_a.id is null then
    raise exception 'abastecimento não encontrado' using errcode = '42501';
  end if;
  perform 1 from public.veiculos where id = v_a.veiculo_id for update;
  select * into v_a from public.abastecimentos where id = p_id;
  if v_a.cancelado_em is not null then
    raise exception 'Este abastecimento já foi cancelado.' using errcode = 'P0001';
  end if;
  if v_a.ja_no_sim then
    raise exception 'Este abastecimento já foi enviado ao SIM. A correção é por requerimento ao TCE.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.abastecimentos set cancelado_em = now(), cancelado_por = auth.uid(), motivo_cancelamento = trim(p_motivo)
  where id = p_id;
end
$$;

revoke execute on function public.lancar_abastecimento(uuid, date, time, integer, text, text, numeric, numeric, numeric, text, uuid, text, text, text, text[]),
  public.cancelar_abastecimento(uuid, text) from public, anon;
grant execute on function public.lancar_abastecimento(uuid, date, time, integer, text, text, numeric, numeric, numeric, text, uuid, text, text, text, text[]),
  public.cancelar_abastecimento(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS e GRANT. Sem INSERT, UPDATE nem DELETE: tudo pelas funções.
-- ---------------------------------------------------------------------------
alter table public.abastecimentos enable row level security;
grant select on public.abastecimentos to authenticated;
create policy abastecimentos_le on public.abastecimentos for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.veiculo_na_minha_unidade(veiculo_id)));

-- O gestor geral lê a trilha dos abastecimentos, para o histórico.
alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos']));

-- A ficha do veículo mostra a última leitura, agora com os abastecimentos.
create or replace view public.veiculos_situacao with (security_invoker = true) as
select v.id, v.entidade_id, v.renavam, v.placa, v.marca, v.modelo, v.vinculacao, v.combustivel, v.tipo_veiculo,
  v.medidor, v.horimetro,
  case
    when d.id is not null then case d.finalidade when '8' then '3' when '9' then '4' else '1' end
    when b.motivo = '1' then '6'
    when b.motivo = '4' then '7'
    when b.motivo = '5' then '5'
    when b.motivo = '6' then '2'
  end as situacao,
  d.finalidade, u.nome as uo_nome, o.nome as orgao_nome, u.unidade_id,
  greatest(v.odometro,
    (select max(l.odometro) from public.leituras l where l.veiculo_id = v.id),
    (select max(x.odometro) from public.destinacoes x where x.veiculo_id = v.id),
    (select max(x.odometro) from public.baixas x where x.veiculo_id = v.id),
    (select max(x.odometro) from public.abastecimentos x where x.veiculo_id = v.id and x.cancelado_em is null)) as ultima_leitura
from public.veiculos v
left join lateral (
  select x.* from public.destinacoes x
  where x.veiculo_id = v.id
    and x.exercicio = (select max(y.exercicio) from public.destinacoes y where y.veiculo_id = v.id)
    and not exists (select 1 from public.baixas z where z.destinacao_id = x.id)
  order by x.data_inclusao desc, x.criado_em desc limit 1
) d on true
left join lateral (
  select x.motivo from public.baixas x where x.veiculo_id = v.id order by x.data desc, x.criado_em desc limit 1
) b on true
left join public.unidades_orcamentarias u on u.id = d.uo_id
left join public.orgaos o on o.id = u.orgao_id;
