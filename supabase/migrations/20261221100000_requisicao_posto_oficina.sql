-- Etapa 8b: requisição de abastecimento (com código para o posto), bloqueio sem autorização prévia, cotas,
-- conferência de nota do posto, solicitação de manutenção com cotação e acesso do posto e da oficina.
-- Plano: docs/fases/etapa-8b-requisicao-posto-oficina.md. Prova: supabase/tests/requisicao_posto_oficina.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta tabelas e funções. As duas funções que já existem
-- (app.gravar_abastecimento e public.lancar_abastecimento) mantêm a assinatura e o comportamento, até a entidade
-- ligar a regra "exigir requisição".

-- ---------------------------------------------------------------------------
-- Perfis de fora: posto e oficina entram sem unidade
-- ---------------------------------------------------------------------------
do $$
declare c record;
begin
  -- A trava antiga ("sem unidade só administrador, gestor geral e controle interno") ganha nome próprio.
  for c in select conname from pg_constraint
           where conrelid = 'public.vinculos'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%unidade_id is not null%' loop
    execute format('alter table public.vinculos drop constraint %I', c.conname);
  end loop;
end
$$;
alter table public.vinculos add constraint vinculos_papel_sem_unidade
  check (unidade_id is not null or papel in ('administrador', 'gestor_geral', 'controle_interno', 'posto', 'oficina'));

create table public.acessos_fornecedor (
  usuario_id uuid primary key,
  entidade_id uuid not null,
  fornecedor_id uuid not null,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  foreign key (usuario_id, entidade_id) references public.usuarios (id, entidade_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id)
);
create index acessos_fornecedor_idx on public.acessos_fornecedor (fornecedor_id);

-- O fornecedor da pessoa de fora (posto ou oficina), ou nulo.
create function app.meu_fornecedor() returns uuid
language sql stable security definer set search_path = '' as $$
  select a.fornecedor_id from public.acessos_fornecedor a
  where a.usuario_id = auth.uid() and a.entidade_id = app.entidade_atual()
$$;

create function public.vincular_fornecedor(p_usuario uuid, p_fornecedor uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_tipo text; v_papel public.papel;
begin
  if v_entidade is null or not coalesce(app.tem_papel('administrador'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select f.tipo into v_tipo from public.fornecedores f where f.id = p_fornecedor and f.entidade_id = v_entidade and f.ativo;
  select v.papel into v_papel from public.vinculos v
  where v.usuario_id = p_usuario and v.entidade_id = v_entidade and v.ativo and v.papel in ('posto', 'oficina') limit 1;
  if v_tipo is null or v_papel is null or v_tipo <> v_papel::text then
    raise exception 'O perfil da pessoa (posto ou oficina) tem de combinar com o tipo do fornecedor.' using errcode = 'P0001';
  end if;
  insert into public.acessos_fornecedor (usuario_id, entidade_id, fornecedor_id) values (p_usuario, v_entidade, p_fornecedor)
  on conflict (usuario_id) do update set fornecedor_id = excluded.fornecedor_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Regra da entidade: exigir requisição antes de abastecer
-- ---------------------------------------------------------------------------
create table public.entidade_regras (
  entidade_id uuid primary key references public.entidades (id),
  exigir_autorizacao boolean not null default false,
  validade_horas integer not null default 24 check (validade_horas between 1 and 168),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);

create function public.definir_regra_abastecimento(p_exigir boolean, p_horas integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral', 'administrador'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_horas is null or p_horas not between 1 and 168 then
    raise exception 'A validade vai de 1 a 168 horas.' using errcode = 'P0001';
  end if;
  insert into public.entidade_regras (entidade_id, exigir_autorizacao, validade_horas) values (v_entidade, p_exigir, p_horas)
  on conflict (entidade_id) do update set exigir_autorizacao = excluded.exigir_autorizacao,
    validade_horas = excluded.validade_horas, atualizado_em = now(), atualizado_por = auth.uid();
end
$$;

-- ---------------------------------------------------------------------------
-- Requisições de abastecimento
-- ---------------------------------------------------------------------------
create table public.requisicoes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  ano integer not null check (ano between 2020 and 2100),
  numero integer not null check (numero > 0),
  codigo text not null check (codigo ~ '^REQ-[0-9]{4}-[0-9]{4,}$'),
  veiculo_id uuid not null,
  fornecedor_id uuid not null,
  veiculo_resumo text not null check (length(veiculo_resumo) <= 120),
  combustivel text not null check (combustivel ~ '^[GEDNL]$'),
  litros_max numeric(10, 3) not null check (litros_max > 0),
  valida_ate timestamptz not null,
  situacao text not null default 'emitida' check (situacao in ('emitida', 'confirmada', 'cancelada')),
  emitida_por uuid not null default auth.uid(),
  emitida_em timestamptz not null default now(),
  confirmada_em timestamptz,
  confirmada_por uuid,
  abastecimento_id uuid,
  litros_confirmados numeric(10, 3),
  valor_confirmado numeric(10, 2),
  cancelado_em timestamptz,
  cancelado_por uuid,
  motivo_cancelamento text check (length(trim(motivo_cancelamento)) between 10 and 300),
  unique (entidade_id, codigo),
  unique (entidade_id, ano, numero),
  unique (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id),
  foreign key (abastecimento_id, entidade_id) references public.abastecimentos (id, entidade_id),
  check ((situacao = 'confirmada') = (confirmada_em is not null and abastecimento_id is not null)),
  check ((situacao = 'cancelada') = (cancelado_em is not null and motivo_cancelamento is not null))
);
create index requisicoes_entidade_idx on public.requisicoes (entidade_id, emitida_em desc);
create index requisicoes_veiculo_idx on public.requisicoes (veiculo_id, situacao);
create index requisicoes_fornecedor_idx on public.requisicoes (fornecedor_id, situacao);

-- ---------------------------------------------------------------------------
-- Cotas de consumo por veículo ou por secretaria
-- ---------------------------------------------------------------------------
create table public.cotas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid,
  unidade_id uuid,
  litros_mes numeric(10, 1) not null check (litros_mes > 0),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (unidade_id, entidade_id) references public.unidades (id, entidade_id),
  check ((veiculo_id is null) <> (unidade_id is null))
);
create unique index cotas_veiculo on public.cotas (veiculo_id) where veiculo_id is not null;
create unique index cotas_unidade on public.cotas (unidade_id) where unidade_id is not null;

-- ---------------------------------------------------------------------------
-- Conferência de nota do posto
-- ---------------------------------------------------------------------------
create table public.notas_posto (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  fornecedor_id uuid not null,
  numero text not null check (length(trim(numero)) between 1 and 40),
  inicio date not null,
  fim date not null,
  valor_nota numeric(12, 2) not null check (valor_nota > 0),
  valor_sistema numeric(12, 2) not null,
  litros_sistema numeric(12, 3) not null,
  lancamentos integer not null,
  situacao text not null check (situacao in ('conferida', 'divergente')),
  observacao text not null default '' check (length(observacao) <= 300),
  conferida_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  unique (entidade_id, fornecedor_id, numero),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id),
  check (fim >= inicio)
);

-- ---------------------------------------------------------------------------
-- Solicitação de manutenção e cotação entre oficinas
-- ---------------------------------------------------------------------------
create table public.pedidos_servico (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  ano integer not null check (ano between 2020 and 2100),
  numero integer not null check (numero > 0),
  veiculo_id uuid not null,
  veiculo_resumo text not null check (length(veiculo_resumo) <= 120),
  descricao text not null check (length(trim(descricao)) between 10 and 500),
  urgencia text not null default 'normal' check (urgencia in ('normal', 'alta', 'parado')),
  situacao text not null default 'aberta' check (situacao in ('aberta', 'escolhida', 'cancelada')),
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  escolhido_em timestamptz,
  escolhido_por uuid,
  motivo_escolha text check (length(trim(motivo_escolha)) between 10 and 300),
  cancelado_em timestamptz,
  motivo_cancelamento text check (length(trim(motivo_cancelamento)) between 10 and 300),
  unique (entidade_id, ano, numero),
  unique (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  check ((situacao = 'escolhida') = (escolhido_em is not null)),
  check ((situacao = 'cancelada') = (cancelado_em is not null and motivo_cancelamento is not null))
);
create index pedidos_servico_entidade_idx on public.pedidos_servico (entidade_id, criado_em desc);

create table public.cotacoes_servico (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  pedido_id uuid not null,
  fornecedor_id uuid not null,
  situacao text not null default 'pedida' check (situacao in ('pedida', 'orcada', 'escolhida', 'recusada')),
  valor numeric(12, 2) check (valor > 0),
  prazo_dias integer check (prazo_dias between 1 and 365),
  observacao text not null default '' check (length(observacao) <= 300),
  orcado_em timestamptz,
  concluido_em date,
  criado_em timestamptz not null default now(),
  unique (pedido_id, fornecedor_id),
  foreign key (pedido_id, entidade_id) references public.pedidos_servico (id, entidade_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id),
  check ((situacao in ('orcada', 'escolhida')) = (valor is not null and prazo_dias is not null) or situacao = 'recusada'),
  check (concluido_em is null or situacao = 'escolhida')
);
create index cotacoes_servico_fornecedor_idx on public.cotacoes_servico (fornecedor_id, situacao);

create trigger auditar after insert or update on public.acessos_fornecedor for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.entidade_regras for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.requisicoes for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.cotas for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.notas_posto for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.pedidos_servico for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.cotacoes_servico for each row execute function app.auditar_sem();

-- ---------------------------------------------------------------------------
-- Apoio
-- ---------------------------------------------------------------------------
create function app.unidade_do_veiculo(p_veiculo uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.unidade_id from public.destinacoes d
  join public.unidades_orcamentarias u on u.id = d.uo_id
  where d.veiculo_id = p_veiculo
    and d.exercicio = (select max(x.exercicio) from public.destinacoes x where x.veiculo_id = p_veiculo)
    and not exists (select 1 from public.baixas b where b.destinacao_id = d.id)
  limit 1
$$;

-- Litros do mês: o que já abasteceu mais o que está autorizado e ainda vale.
create function app.litros_no_mes(p_veiculo uuid, p_hoje date) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(a.quantidade) from public.abastecimentos a
                   where a.veiculo_id = p_veiculo and a.unidade_medida = '1' and a.cancelado_em is null
                     and a.data >= date_trunc('month', p_hoje)::date and a.data < (date_trunc('month', p_hoje) + interval '1 month')::date), 0)
       + coalesce((select sum(r.litros_max) from public.requisicoes r
                   where r.veiculo_id = p_veiculo and r.situacao = 'emitida' and r.valida_ate > now()
                     and r.emitida_em >= date_trunc('month', p_hoje)), 0)
$$;

-- shortcut: soma veículo a veículo; uma frota municipal tem centenas de veículos, não milhares. Subir para uma visão
-- materializada se passar disso.
create function app.litros_unidade_no_mes(p_unidade uuid, p_hoje date) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(app.litros_no_mes(v.id, p_hoje)), 0) from public.veiculos v
  where v.entidade_id = app.entidade_atual() and app.unidade_do_veiculo(v.id) = p_unidade
$$;

create function app.pode_ver_pedido_servico(p_pedido uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pedidos_servico p
    where p.id = p_pedido and p.entidade_id = app.entidade_atual()
      and (app.pode_ver_veiculo(p.veiculo_id)
           or (app.tem_papel('oficina') and exists (select 1 from public.cotacoes_servico c
               where c.pedido_id = p.id and c.fornecedor_id = app.meu_fornecedor())))
  )
$$;

create function app.resumo_do_veiculo(p_veiculo uuid) returns text
language sql stable security definer set search_path = '' as $$
  select left(coalesce(v.placa, 'sem placa') || ', ' || v.marca || ' ' || v.modelo || ' ' || v.ano_modelo::text, 120)
  from public.veiculos v where v.id = p_veiculo
$$;

-- ---------------------------------------------------------------------------
-- Abastecimento: o miolo passa a receber a entidade, para o posto poder gravar com a requisição
-- ---------------------------------------------------------------------------
create function app.gravar_abastecimento_em(
  p_entidade uuid, p_veiculo uuid, p_data date, p_hora time, p_odometro integer, p_combustivel text, p_unidade text,
  p_quantidade numeric, p_preco numeric, p_total numeric, p_pagamento text, p_fornecedor uuid,
  p_cpf text, p_nome text, p_empenho text, p_alertas text[], p_origem text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := p_entidade;
  v_v public.veiculos;
  v_destinacao uuid;
  v_tipo_fornecedor text;
  v_os text;
  v_ultima integer;
  v_depois integer;
  v_id uuid;
begin
  if v_entidade is null or v_entidade is distinct from app.entidade_atual() or not coalesce(app.modulo_ativo('combustivel'), false) then
    raise exception 'módulo desligado' using errcode = '42501';
  end if;
  select * into v_v from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  -- Quem pode chamar é decidido por quem chama (gestor geral, ou o posto com requisição válida).
  if v_v.id is null then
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

  v_os := app.os_aberta_do_veiculo(p_veiculo, p_data);
  if v_os is not null then
    raise exception 'O veículo está em manutenção: a ordem de serviço % está aberta. Conclua a ordem antes de abastecer.', v_os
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

-- A função de antes vira só a porta do gestor geral e chama o miolo.
create or replace function app.gravar_abastecimento(
  p_veiculo uuid, p_data date, p_hora time, p_odometro integer, p_combustivel text, p_unidade text,
  p_quantidade numeric, p_preco numeric, p_total numeric, p_pagamento text, p_fornecedor uuid,
  p_cpf text, p_nome text, p_empenho text, p_alertas text[], p_origem text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return app.gravar_abastecimento_em(v_entidade, p_veiculo, p_data, p_hora, p_odometro, p_combustivel, p_unidade, p_quantidade,
    p_preco, p_total, p_pagamento, p_fornecedor, p_cpf, p_nome, p_empenho, p_alertas, p_origem);
end
$$;

-- Lançamento do gestor: se a entidade exige requisição, ele gasta uma requisição válida do veículo naquele posto.
create or replace function public.lancar_abastecimento(
  p_veiculo uuid, p_data date, p_hora time, p_odometro integer, p_combustivel text, p_unidade text,
  p_quantidade numeric, p_preco numeric, p_total numeric, p_pagamento text, p_fornecedor uuid,
  p_cpf text, p_nome text, p_empenho text, p_alertas text[]
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_exige boolean;
  v_req public.requisicoes;
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select coalesce(r.exigir_autorizacao, false) into v_exige from public.entidade_regras r where r.entidade_id = v_entidade;
  if coalesce(v_exige, false) then
    select * into v_req from public.requisicoes r
    where r.entidade_id = v_entidade and r.veiculo_id = p_veiculo and r.fornecedor_id = p_fornecedor
      and r.situacao = 'emitida' and r.valida_ate > now()
    order by r.emitida_em limit 1 for update;
    if v_req.id is null then
      raise exception 'Esta entidade só aceita abastecimento com requisição prévia. Emita a requisição deste veículo neste posto antes.'
        using errcode = 'P0001';
    end if;
    if p_unidade = '1' and p_quantidade > v_req.litros_max then
      raise exception 'Acima do que a requisição autorizou (% L).', v_req.litros_max using errcode = 'P0001';
    end if;
  end if;
  v_id := app.gravar_abastecimento(p_veiculo, p_data, p_hora, p_odometro, p_combustivel, p_unidade, p_quantidade,
    p_preco, p_total, p_pagamento, p_fornecedor, p_cpf, p_nome, p_empenho, p_alertas, 'manual');
  if v_req.id is not null then
    update public.requisicoes set situacao = 'confirmada', confirmada_em = now(), confirmada_por = auth.uid(),
      abastecimento_id = v_id, litros_confirmados = p_quantidade, valor_confirmado = p_total
    where id = v_req.id;
  end if;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Requisições: emitir, cancelar, confirmar no posto
-- ---------------------------------------------------------------------------
create function public.emitir_requisicao(p_veiculo uuid, p_fornecedor uuid, p_combustivel text, p_litros numeric) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_v public.veiculos;
  v_horas integer;
  v_ano integer := extract(year from app.hoje());
  v_numero integer;
  v_id uuid;
  v_cota public.cotas;
  v_unidade uuid;
  v_uso numeric;
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('combustivel'), false) then
    raise exception 'módulo desligado' using errcode = '42501';
  end if;
  select * into v_v from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  if v_v.id is null or not (coalesce(app.tem_papel('gestor_geral'), false)
       or (coalesce(app.tem_papel('responsavel_transporte'), false) and app.veiculo_na_minha_unidade(p_veiculo))) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if not exists (select 1 from public.fornecedores f where f.id = p_fornecedor and f.entidade_id = v_entidade
                 and f.tipo = 'posto' and f.ativo) then
    raise exception 'Escolha um posto ativo da lista.' using errcode = 'P0001';
  end if;
  if p_litros is null or p_litros <= 0 then
    raise exception 'Informe quantos litros a requisição autoriza.' using errcode = 'P0001';
  end if;
  if v_v.capacidade_tanque is not null and p_litros > v_v.capacidade_tanque then
    raise exception 'Acima da capacidade do tanque (% L).', v_v.capacidade_tanque using errcode = 'P0001';
  end if;
  if not (case v_v.combustivel
      when 'F' then p_combustivel in ('G', 'E') when 'N' then p_combustivel in ('G', 'N')
      when 'T' then p_combustivel in ('E', 'N') when 'H' then p_combustivel in ('G', 'E', 'L')
      else p_combustivel = v_v.combustivel end) then
    raise exception 'O combustível é diferente do cadastrado para este veículo.' using errcode = 'P0001';
  end if;
  if app.os_aberta_do_veiculo(p_veiculo, app.hoje()) is not null then
    raise exception 'O veículo está em manutenção, com ordem de serviço aberta. Conclua a ordem antes de requisitar.'
      using errcode = 'P0001';
  end if;

  -- Cotas: a do veículo e a da secretaria dele.
  select * into v_cota from public.cotas c where c.veiculo_id = p_veiculo and c.ativa;
  if v_cota.id is not null then
    v_uso := app.litros_no_mes(p_veiculo, app.hoje());
    if v_uso + p_litros > v_cota.litros_mes then
      raise exception 'Passa da cota do veículo: % L no mês, já usados ou autorizados % L.', v_cota.litros_mes, v_uso
        using errcode = 'P0001';
    end if;
  end if;
  v_unidade := app.unidade_do_veiculo(p_veiculo);
  if v_unidade is not null then
    select * into v_cota from public.cotas c where c.unidade_id = v_unidade and c.ativa;
    if v_cota.id is not null then
      v_uso := app.litros_unidade_no_mes(v_unidade, app.hoje());
      if v_uso + p_litros > v_cota.litros_mes then
        raise exception 'Passa da cota da secretaria: % L no mês, já usados ou autorizados % L.', v_cota.litros_mes, v_uso
          using errcode = 'P0001';
      end if;
    end if;
  end if;

  select coalesce(r.validade_horas, 24) into v_horas from public.entidade_regras r where r.entidade_id = v_entidade;
  perform app.travar_numero(v_entidade, 'requisicao');
  select coalesce(max(numero), 0) + 1 into v_numero from public.requisicoes where entidade_id = v_entidade and ano = v_ano;
  insert into public.requisicoes (entidade_id, ano, numero, codigo, veiculo_id, fornecedor_id, veiculo_resumo, combustivel,
    litros_max, valida_ate)
  values (v_entidade, v_ano, v_numero, 'REQ-' || v_ano || '-' || lpad(v_numero::text, 4, '0'), p_veiculo, p_fornecedor,
    app.resumo_do_veiculo(p_veiculo), p_combustivel, p_litros, now() + make_interval(hours => coalesce(v_horas, 24)))
  returning id into v_id;
  return v_id;
end
$$;

create function public.cancelar_requisicao(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_r public.requisicoes;
begin
  select * into v_r from public.requisicoes where id = p_id and entidade_id = v_entidade for update;
  if v_r.id is null or not (v_r.emitida_por = auth.uid() or coalesce(app.tem_papel('gestor_geral'), false)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_r.situacao <> 'emitida' then
    raise exception 'Só se cancela requisição que ainda não foi usada.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.requisicoes set situacao = 'cancelada', cancelado_em = now(), cancelado_por = auth.uid(),
    motivo_cancelamento = trim(p_motivo) where id = p_id;
end
$$;

-- O posto confere o código antes de digitar os litros.
create function public.consultar_requisicao(p_codigo text) returns table (codigo text, veiculo_resumo text, combustivel text,
  litros_max numeric, valida_ate timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_forn uuid := app.meu_fornecedor(); v_r public.requisicoes;
begin
  if v_entidade is null or v_forn is null or not coalesce(app.tem_papel('posto'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_r from public.requisicoes r
  where r.entidade_id = v_entidade and r.fornecedor_id = v_forn and r.codigo = upper(trim(p_codigo));
  if v_r.id is null then
    raise exception 'Código não encontrado. Confira com o motorista.' using errcode = 'P0001';
  end if;
  if v_r.situacao = 'confirmada' then raise exception 'Este QR já foi usado.' using errcode = 'P0001'; end if;
  if v_r.situacao = 'cancelada' then raise exception 'Esta requisição foi cancelada.' using errcode = 'P0001'; end if;
  if v_r.valida_ate <= now() then
    raise exception 'Esta requisição venceu. Peça uma nova ao responsável.' using errcode = 'P0001';
  end if;
  return query select v_r.codigo, v_r.veiculo_resumo, v_r.combustivel, v_r.litros_max, v_r.valida_ate;
end
$$;

-- Uso único: a linha da requisição fica travada até o fim.
create function public.confirmar_requisicao(p_codigo text, p_odometro integer, p_quantidade numeric, p_preco numeric,
  p_cpf text, p_nome text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual(); v_forn uuid := app.meu_fornecedor();
  v_r public.requisicoes; v_total numeric; v_id uuid;
begin
  if v_entidade is null or v_forn is null or not coalesce(app.tem_papel('posto'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_r from public.requisicoes r
  where r.entidade_id = v_entidade and r.fornecedor_id = v_forn and r.codigo = upper(trim(p_codigo)) for update;
  if v_r.id is null then
    raise exception 'Código não encontrado. Confira com o motorista.' using errcode = 'P0001';
  end if;
  if v_r.situacao = 'confirmada' then raise exception 'Este QR já foi usado.' using errcode = 'P0001'; end if;
  if v_r.situacao = 'cancelada' then raise exception 'Esta requisição foi cancelada.' using errcode = 'P0001'; end if;
  if v_r.valida_ate <= now() then
    raise exception 'Esta requisição venceu. Peça uma nova ao responsável.' using errcode = 'P0001';
  end if;
  if p_quantidade is null or p_quantidade <= 0 or p_preco is null or p_preco <= 0 then
    raise exception 'Informe os litros e o preço por litro.' using errcode = 'P0001';
  end if;
  if p_quantidade > v_r.litros_max then
    raise exception 'Acima do que a requisição autorizou (% L).', v_r.litros_max using errcode = 'P0001';
  end if;
  v_total := round(p_quantidade * p_preco, 2);
  v_id := app.gravar_abastecimento_em(v_entidade, v_r.veiculo_id, app.hoje(),
    (now() at time zone 'America/Fortaleza')::time(0), p_odometro, v_r.combustivel, '1', p_quantidade, p_preco, v_total,
    '1', v_r.fornecedor_id, p_cpf, p_nome, '', '{}', 'manual');
  update public.requisicoes set situacao = 'confirmada', confirmada_em = now(), confirmada_por = auth.uid(),
    abastecimento_id = v_id, litros_confirmados = p_quantidade, valor_confirmado = v_total where id = v_r.id;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Cotas
-- ---------------------------------------------------------------------------
create function public.definir_cota(p_veiculo uuid, p_unidade uuid, p_litros numeric) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if (p_veiculo is null) = (p_unidade is null) then
    raise exception 'Escolha um veículo ou uma secretaria, não os dois.' using errcode = 'P0001';
  end if;
  if p_litros is null or p_litros <= 0 then
    raise exception 'Informe a cota em litros por mês.' using errcode = 'P0001';
  end if;
  if p_veiculo is not null then
    insert into public.cotas (entidade_id, veiculo_id, litros_mes) values (v_entidade, p_veiculo, p_litros)
    on conflict (veiculo_id) where veiculo_id is not null do update set litros_mes = excluded.litros_mes, ativa = true
    returning id into v_id;
  else
    insert into public.cotas (entidade_id, unidade_id, litros_mes) values (v_entidade, p_unidade, p_litros)
    on conflict (unidade_id) where unidade_id is not null do update set litros_mes = excluded.litros_mes, ativa = true
    returning id into v_id;
  end if;
  return v_id;
end
$$;

create function public.desativar_cota(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if app.entidade_atual() is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.cotas set ativa = false where id = p_id and entidade_id = app.entidade_atual();
end
$$;

create function public.cotas_com_consumo() returns table (id uuid, veiculo_id uuid, unidade_id uuid, litros_mes numeric, consumido numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if app.entidade_atual() is null or not coalesce(app.tem_papel('gestor_geral', 'administrador', 'controle_interno'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return query
    select c.id, c.veiculo_id, c.unidade_id, c.litros_mes,
      case when c.veiculo_id is not null then app.litros_no_mes(c.veiculo_id, app.hoje())
           else app.litros_unidade_no_mes(c.unidade_id, app.hoje()) end
    from public.cotas c where c.entidade_id = app.entidade_atual() and c.ativa;
end
$$;

-- ---------------------------------------------------------------------------
-- Nota do posto: o sistema soma o período e aponta a diferença
-- ---------------------------------------------------------------------------
create function public.registrar_nota_posto(p_fornecedor uuid, p_numero text, p_inicio date, p_fim date, p_valor numeric,
  p_observacao text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_valor numeric; v_litros numeric; v_qtd integer; v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('fiscal_contrato', 'gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if not exists (select 1 from public.fornecedores f where f.id = p_fornecedor and f.entidade_id = v_entidade and f.tipo = 'posto') then
    raise exception 'Escolha um posto da lista.' using errcode = 'P0001';
  end if;
  if p_inicio is null or p_fim is null or p_fim < p_inicio then
    raise exception 'O fim do período não pode ser antes do início.' using errcode = 'P0001';
  end if;
  if p_valor is null or p_valor <= 0 then
    raise exception 'Informe o valor da nota.' using errcode = 'P0001';
  end if;
  select coalesce(sum(a.valor_total), 0), coalesce(sum(a.quantidade) filter (where a.unidade_medida = '1'), 0), count(*)
    into v_valor, v_litros, v_qtd
  from public.abastecimentos a
  where a.entidade_id = v_entidade and a.fornecedor_id = p_fornecedor and a.cancelado_em is null
    and a.data between p_inicio and p_fim;
  begin
    insert into public.notas_posto (entidade_id, fornecedor_id, numero, inicio, fim, valor_nota, valor_sistema, litros_sistema,
      lancamentos, situacao, observacao)
    values (v_entidade, p_fornecedor, trim(p_numero), p_inicio, p_fim, p_valor, v_valor, v_litros, v_qtd,
      case when abs(p_valor - v_valor) < 0.01 then 'conferida' else 'divergente' end, coalesce(trim(p_observacao), ''))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Esta nota já foi registrada para este posto.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Manutenção: pedido, orçamentos, escolha
-- ---------------------------------------------------------------------------
create function public.enviar_pedido_servico(p_veiculo uuid, p_descricao text, p_urgencia text, p_oficinas uuid[]) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual(); v_ano integer := extract(year from app.hoje()); v_numero integer; v_id uuid;
  v_n integer;
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('manutencao'), false) then
    raise exception 'módulo desligado' using errcode = '42501';
  end if;
  perform 1 from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  if not found or not (coalesce(app.tem_papel('gestor_geral'), false)
       or (coalesce(app.tem_papel('responsavel_transporte'), false) and app.veiculo_na_minha_unidade(p_veiculo))) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select count(*) into v_n from public.fornecedores f
  where f.id = any (coalesce(p_oficinas, '{}')) and f.entidade_id = v_entidade and f.tipo = 'oficina' and f.ativo;
  if coalesce(cardinality(p_oficinas), 0) = 0 or v_n <> cardinality(p_oficinas) or v_n > 5 then
    raise exception 'Escolha de 1 a 5 oficinas ativas da lista.' using errcode = 'P0001';
  end if;
  perform app.travar_numero(v_entidade, 'pedido_servico');
  select coalesce(max(numero), 0) + 1 into v_numero from public.pedidos_servico where entidade_id = v_entidade and ano = v_ano;
  insert into public.pedidos_servico (entidade_id, ano, numero, veiculo_id, veiculo_resumo, descricao, urgencia)
  values (v_entidade, v_ano, v_numero, p_veiculo, app.resumo_do_veiculo(p_veiculo), trim(p_descricao), p_urgencia)
  returning id into v_id;
  insert into public.cotacoes_servico (entidade_id, pedido_id, fornecedor_id)
  select v_entidade, v_id, f from unnest(p_oficinas) f;
  return v_id;
end
$$;

create function public.orcar_servico(p_cotacao uuid, p_valor numeric, p_prazo integer, p_observacao text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_forn uuid := app.meu_fornecedor(); v_c public.cotacoes_servico;
begin
  if v_entidade is null or v_forn is null or not coalesce(app.tem_papel('oficina'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_c from public.cotacoes_servico where id = p_cotacao and entidade_id = v_entidade and fornecedor_id = v_forn for update;
  if v_c.id is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_c.situacao not in ('pedida', 'orcada') then
    raise exception 'Este pedido já foi decidido.' using errcode = 'P0001';
  end if;
  if p_valor is null or p_valor <= 0 or p_prazo is null or p_prazo not between 1 and 365 then
    raise exception 'Informe o valor e o prazo em dias (1 a 365).' using errcode = 'P0001';
  end if;
  update public.cotacoes_servico set situacao = 'orcada', valor = p_valor, prazo_dias = p_prazo,
    observacao = coalesce(trim(p_observacao), ''), orcado_em = now() where id = p_cotacao;
end
$$;

create function public.escolher_cotacao(p_cotacao uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_c public.cotacoes_servico; v_p public.pedidos_servico; v_menor numeric;
begin
  select * into v_c from public.cotacoes_servico where id = p_cotacao and entidade_id = v_entidade;
  if v_c.id is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_p from public.pedidos_servico where id = v_c.pedido_id for update;
  if not (coalesce(app.tem_papel('gestor_geral'), false)
          or (coalesce(app.tem_papel('responsavel_transporte'), false) and app.veiculo_na_minha_unidade(v_p.veiculo_id))) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_p.situacao <> 'aberta' then
    raise exception 'Este pedido já foi decidido ou cancelado.' using errcode = 'P0001';
  end if;
  select * into v_c from public.cotacoes_servico where id = p_cotacao;
  if v_c.situacao <> 'orcada' then
    raise exception 'Escolha um orçamento já recebido.' using errcode = 'P0001';
  end if;
  select min(valor) into v_menor from public.cotacoes_servico where pedido_id = v_p.id and situacao = 'orcada';
  if v_c.valor > v_menor and (p_motivo is null or length(trim(p_motivo)) < 10) then
    raise exception 'Não é o menor valor: explique o motivo da escolha (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.cotacoes_servico set situacao = case when id = p_cotacao then 'escolhida' else 'recusada' end
  where pedido_id = v_p.id;
  update public.pedidos_servico set situacao = 'escolhida', escolhido_em = now(), escolhido_por = auth.uid(),
    motivo_escolha = nullif(trim(coalesce(p_motivo, '')), '') where id = v_p.id;
end
$$;

create function public.cancelar_pedido_servico(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_p public.pedidos_servico;
begin
  select * into v_p from public.pedidos_servico where id = p_id and entidade_id = v_entidade for update;
  if v_p.id is null or not (v_p.criado_por = auth.uid() or coalesce(app.tem_papel('gestor_geral'), false)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_p.situacao <> 'aberta' then
    raise exception 'Só se cancela pedido que ainda está aberto.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.pedidos_servico set situacao = 'cancelada', cancelado_em = now(), motivo_cancelamento = trim(p_motivo) where id = p_id;
end
$$;

create function public.concluir_servico_oficina(p_cotacao uuid, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_forn uuid := app.meu_fornecedor();
begin
  if v_entidade is null or v_forn is null or not coalesce(app.tem_papel('oficina'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_data is null or p_data > app.hoje() then
    raise exception 'A data de conclusão não pode ser depois de hoje.' using errcode = 'P0001';
  end if;
  update public.cotacoes_servico set concluido_em = p_data
  where id = p_cotacao and entidade_id = v_entidade and fornecedor_id = v_forn and situacao = 'escolhida' and concluido_em is null;
  if not found then
    raise exception 'Só se conclui serviço autorizado e ainda aberto.' using errcode = 'P0001';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- RLS e GRANTs: só leitura direta; escrita pelas funções acima
-- ---------------------------------------------------------------------------
alter table public.acessos_fornecedor enable row level security;
alter table public.entidade_regras enable row level security;
alter table public.requisicoes enable row level security;
alter table public.cotas enable row level security;
alter table public.notas_posto enable row level security;
alter table public.pedidos_servico enable row level security;
alter table public.cotacoes_servico enable row level security;
grant select on public.acessos_fornecedor, public.entidade_regras, public.requisicoes, public.cotas, public.notas_posto,
  public.pedidos_servico, public.cotacoes_servico to authenticated;

create policy acessos_fornecedor_le on public.acessos_fornecedor for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (usuario_id = (select auth.uid()) or (select app.tem_papel('administrador', 'gestor_geral'))));
create policy entidade_regras_le on public.entidade_regras for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno',
    'responsavel_transporte', 'fiscal_contrato')));
create policy requisicoes_le on public.requisicoes for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (app.pode_ver_veiculo(veiculo_id)
              or ((select app.tem_papel('posto')) and fornecedor_id = (select app.meu_fornecedor()))));
create policy cotas_le on public.cotas for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')));
create policy notas_posto_le on public.notas_posto for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')));
create policy pedidos_servico_le on public.pedidos_servico for select to authenticated
  using (app.pode_ver_pedido_servico(id));
create policy cotacoes_servico_le on public.cotacoes_servico for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (((select app.tem_papel('oficina')) and fornecedor_id = (select app.meu_fornecedor()))
              or (not (select app.tem_papel('oficina')) and app.pode_ver_pedido_servico(pedido_id))));

revoke execute on function app.meu_fornecedor(), app.unidade_do_veiculo(uuid), app.litros_no_mes(uuid, date),
  app.litros_unidade_no_mes(uuid, date), app.pode_ver_pedido_servico(uuid), app.resumo_do_veiculo(uuid),
  app.gravar_abastecimento_em(uuid, uuid, date, time, integer, text, text, numeric, numeric, numeric, text, uuid, text, text, text, text[], text)
  from public, anon, authenticated;
grant execute on function app.meu_fornecedor(), app.pode_ver_pedido_servico(uuid) to authenticated;
revoke execute on function public.vincular_fornecedor(uuid, uuid), public.definir_regra_abastecimento(boolean, integer),
  public.emitir_requisicao(uuid, uuid, text, numeric), public.cancelar_requisicao(uuid, text), public.consultar_requisicao(text),
  public.confirmar_requisicao(text, integer, numeric, numeric, text, text), public.definir_cota(uuid, uuid, numeric),
  public.desativar_cota(uuid), public.cotas_com_consumo(),
  public.registrar_nota_posto(uuid, text, date, date, numeric, text), public.enviar_pedido_servico(uuid, text, text, uuid[]),
  public.orcar_servico(uuid, numeric, integer, text), public.escolher_cotacao(uuid, text),
  public.cancelar_pedido_servico(uuid, text), public.concluir_servico_oficina(uuid, date)
  from public, anon, authenticated;
grant execute on function public.vincular_fornecedor(uuid, uuid), public.definir_regra_abastecimento(boolean, integer),
  public.emitir_requisicao(uuid, uuid, text, numeric), public.cancelar_requisicao(uuid, text), public.consultar_requisicao(text),
  public.confirmar_requisicao(text, integer, numeric, numeric, text, text), public.definir_cota(uuid, uuid, numeric),
  public.desativar_cota(uuid), public.cotas_com_consumo(),
  public.registrar_nota_posto(uuid, text, date, date, numeric, text), public.enviar_pedido_servico(uuid, text, text, uuid[]),
  public.orcar_servico(uuid, numeric, integer, text), public.escolher_cotacao(uuid, text),
  public.cancelar_pedido_servico(uuid, text), public.concluir_servico_oficina(uuid, date) to authenticated;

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
           'acessos_fornecedor', 'entidade_regras', 'requisicoes', 'cotas', 'notas_posto', 'pedidos_servico', 'cotacoes_servico']));
