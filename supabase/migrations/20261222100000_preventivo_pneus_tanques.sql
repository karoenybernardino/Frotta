-- Etapa 8d: planos preventivos, pneus, veículo substituto e tanque próprio de combustível.
-- Plano: docs/fases/etapa-8d-preventivo-pneus-tanques.md. Prova: supabase/tests/preventivo_pneus_tanques.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta tabelas e funções.
-- Saída de tanque próprio NÃO vai para o arquivo 994 do SIM: o TCE-CE ainda não respondeu como tratar fornecedor
-- e preço nesse caso (docs/requisitos.md, RF13). Por isso não cria linha em `abastecimentos`.

-- ---------------------------------------------------------------------------
-- Apoio
-- ---------------------------------------------------------------------------
-- Quem mexe no veículo: o gestor geral, ou o responsável da secretaria dele.
create function app.pode_mexer_veiculo(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.veiculos v
    where v.id = p_veiculo and v.entidade_id = app.entidade_atual()
      and (coalesce(app.tem_papel('gestor_geral'), false)
           or (coalesce(app.tem_papel('responsavel_transporte'), false) and app.veiculo_na_minha_unidade(v.id)))
  )
$$;
grant execute on function app.pode_mexer_veiculo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Planos preventivos (por km, meses ou horas)
-- ---------------------------------------------------------------------------
create table public.planos_preventivos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  item text not null check (length(trim(item)) between 2 and 60),
  medido_em text not null check (medido_em in ('km', 'meses', 'horas')),
  intervalo integer not null check (intervalo between 1 and 999999),
  ultima_data date,
  ultima_leitura integer check (ultima_leitura between 0 and 9999999),
  leitura_atual integer check (leitura_atual between 0 and 9999999), -- só para horas: não há horímetro no sistema
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  check (medido_em = 'meses' or ultima_leitura is not null),
  check (medido_em <> 'meses' or ultima_data is not null)
);
create index planos_veiculo_idx on public.planos_preventivos (veiculo_id) where ativo;

-- ---------------------------------------------------------------------------
-- Pneus
-- ---------------------------------------------------------------------------
create table public.pneus (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  posicao text not null check (length(trim(posicao)) between 1 and 20),
  numero_fogo text not null check (length(trim(numero_fogo)) between 1 and 20),
  marca_medida text not null default '' check (length(marca_medida) <= 60),
  km_instalacao integer not null check (km_instalacao between 0 and 9999999),
  data_instalacao date not null,
  sulco_mm numeric(3, 1) not null check (sulco_mm between 0 and 30),
  ativo boolean not null default true,
  removido_em date,
  km_remocao integer,
  motivo_remocao text check (motivo_remocao in ('troca', 'descarte')),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  check (ativo = (removido_em is null))
);
create unique index pneus_posicao on public.pneus (veiculo_id, posicao) where ativo;
create unique index pneus_fogo on public.pneus (entidade_id, numero_fogo) where ativo;

-- ---------------------------------------------------------------------------
-- Veículo substituto
-- ---------------------------------------------------------------------------
create table public.substituicoes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  parado_id uuid not null,
  substituto_id uuid not null,
  motivo text not null check (length(trim(motivo)) between 5 and 200),
  inicio date not null,
  fim_previsto date,
  encerrada_em date,
  situacao text not null default 'ativa' check (situacao in ('ativa', 'encerrada')),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (parado_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (substituto_id, entidade_id) references public.veiculos (id, entidade_id),
  check (parado_id <> substituto_id),
  check (fim_previsto is null or fim_previsto >= inicio),
  check ((situacao = 'encerrada') = (encerrada_em is not null))
);
create unique index substituicoes_parado on public.substituicoes (parado_id) where situacao = 'ativa';
create unique index substituicoes_substituto on public.substituicoes (substituto_id) where situacao = 'ativa';

-- ---------------------------------------------------------------------------
-- Tanque próprio
-- ---------------------------------------------------------------------------
create table public.tanques (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  nome text not null check (length(trim(nome)) between 2 and 60),
  local text not null default '' check (length(local) <= 80),
  combustivel text not null check (combustivel in ('G', 'E', 'D')),
  capacidade numeric(12, 3) not null check (capacidade > 0),
  minimo numeric(12, 3) not null default 0 check (minimo >= 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  unique (entidade_id, nome),
  check (minimo <= capacidade)
);

-- Cada linha mexe no saldo: entrada e ajuste a mais (+), saída e ajuste a menos (-). O saldo é a soma.
create table public.movimentos_tanque (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  tanque_id uuid not null,
  tipo text not null check (tipo in ('entrada', 'saida', 'transferencia', 'ajuste')),
  data date not null,
  litros numeric(12, 3) not null check (litros <> 0),
  preco_unitario numeric(10, 3) check (preco_unitario > 0),
  valor_total numeric(12, 2),
  nota_fiscal text check (length(nota_fiscal) <= 30),
  empenho text check (length(empenho) <= 20),
  fornecedor_id uuid,
  veiculo_id uuid,
  odometro integer check (odometro between 0 and 999999),
  grupo_id uuid, -- liga as duas pontas de uma transferência
  saldo_medido numeric(12, 3),
  acima_de_2pct boolean not null default false,
  justificativa text check (length(trim(justificativa)) between 20 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  foreign key (tanque_id, entidade_id) references public.tanques (id, entidade_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  check (tipo <> 'entrada' or (litros > 0 and preco_unitario is not null and valor_total is not null and fornecedor_id is not null)),
  check (tipo <> 'saida' or (litros < 0 and veiculo_id is not null and odometro is not null)),
  check (tipo <> 'transferencia' or grupo_id is not null),
  check (tipo <> 'ajuste' or (justificativa is not null and saldo_medido is not null))
);
create index movimentos_tanque_idx on public.movimentos_tanque (tanque_id, data desc, criado_em desc);

create trigger auditar after insert or update on public.planos_preventivos for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.pneus for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.substituicoes for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.tanques for each row execute function app.auditar_sem();
-- Movimento não se altera nem se apaga: só entra.
create trigger auditar after insert on public.movimentos_tanque for each row execute function app.auditar_sem();
create function app.movimento_imutavel() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Movimento de tanque não se altera nem se apaga. Corrija com um ajuste justificado.' using errcode = 'P0001';
end
$$;
create trigger imutavel before update or delete on public.movimentos_tanque for each row execute function app.movimento_imutavel();

create function app.saldo_tanque(p_tanque uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(litros), 0) from public.movimentos_tanque where tanque_id = p_tanque
$$;

-- ---------------------------------------------------------------------------
-- Planos: salvar, registrar revisão, horímetro, desligar
-- ---------------------------------------------------------------------------
create function public.salvar_plano(p_veiculo uuid, p_item text, p_medido text, p_intervalo integer, p_data date, p_leitura integer) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_id uuid;
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('manutencao'), false) then
    raise exception 'módulo desligado' using errcode = '42501';
  end if;
  perform 1 from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  if not found or not app.pode_mexer_veiculo(p_veiculo) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_item is null or length(trim(p_item)) < 2 then
    raise exception 'Digite o item da revisão (ex.: troca de óleo).' using errcode = 'P0001';
  end if;
  if p_medido not in ('km', 'meses', 'horas') or p_intervalo is null or p_intervalo < 1 then
    raise exception 'Informe de quanto em quanto tempo a revisão se repete.' using errcode = 'P0001';
  end if;
  if p_medido = 'meses' and p_data is null then
    raise exception 'Informe a data da última revisão.' using errcode = 'P0001';
  end if;
  if p_medido <> 'meses' and p_leitura is null then
    raise exception 'Informe a leitura (km ou horas) da última revisão.' using errcode = 'P0001';
  end if;
  if p_data is not null and p_data > app.hoje() then
    raise exception 'A data da última revisão não pode ser depois de hoje.' using errcode = 'P0001';
  end if;
  insert into public.planos_preventivos (entidade_id, veiculo_id, item, medido_em, intervalo, ultima_data, ultima_leitura, leitura_atual)
  values (v_entidade, p_veiculo, trim(p_item), p_medido, p_intervalo, p_data, case when p_medido = 'meses' then null else p_leitura end,
    case when p_medido = 'horas' then p_leitura else null end)
  returning id into v_id;
  return v_id;
end
$$;

create function public.registrar_revisao(p_plano uuid, p_data date, p_leitura integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_p public.planos_preventivos;
begin
  select * into v_p from public.planos_preventivos where id = p_plano and entidade_id = app.entidade_atual() for update;
  if v_p.id is null or not app.pode_mexer_veiculo(v_p.veiculo_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_data is null or p_data > app.hoje() then
    raise exception 'A data da revisão não pode ser depois de hoje.' using errcode = 'P0001';
  end if;
  if v_p.medido_em <> 'meses' and (p_leitura is null or p_leitura < coalesce(v_p.ultima_leitura, 0)) then
    raise exception 'A leitura não pode ser menor que a da revisão anterior (%).', coalesce(v_p.ultima_leitura, 0) using errcode = 'P0001';
  end if;
  update public.planos_preventivos set ultima_data = p_data,
    ultima_leitura = case when medido_em = 'meses' then null else p_leitura end,
    leitura_atual = case when medido_em = 'horas' then p_leitura else null end
  where id = p_plano;
end
$$;

create function public.atualizar_horimetro(p_plano uuid, p_leitura integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_p public.planos_preventivos;
begin
  select * into v_p from public.planos_preventivos where id = p_plano and entidade_id = app.entidade_atual() for update;
  if v_p.id is null or not app.pode_mexer_veiculo(v_p.veiculo_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_p.medido_em <> 'horas' then
    raise exception 'Só plano medido em horas usa o horímetro.' using errcode = 'P0001';
  end if;
  if p_leitura is null or p_leitura < coalesce(v_p.leitura_atual, 0) then
    raise exception 'O horímetro não pode ser menor que a última leitura (% h).', coalesce(v_p.leitura_atual, 0) using errcode = 'P0001';
  end if;
  update public.planos_preventivos set leitura_atual = p_leitura where id = p_plano;
end
$$;

create function public.desligar_plano(p_plano uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_v uuid;
begin
  select veiculo_id into v_v from public.planos_preventivos where id = p_plano and entidade_id = app.entidade_atual();
  if v_v is null or not app.pode_mexer_veiculo(v_v) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.planos_preventivos set ativo = false where id = p_plano;
end
$$;

-- Planos com a leitura de hoje: o km vem do hodômetro mais recente; as horas, do que se informou.
create function public.planos_com_leitura() returns table (id uuid, veiculo_id uuid, item text, medido_em text, intervalo integer,
  ultima_data date, ultima_leitura integer, atual integer, hoje date)
language sql stable security definer set search_path = '' as $$
  select p.id, p.veiculo_id, p.item, p.medido_em, p.intervalo, p.ultima_data, p.ultima_leitura,
    case p.medido_em when 'km' then app.ultima_leitura(p.veiculo_id, app.hoje()) when 'horas' then p.leitura_atual end, app.hoje()
  from public.planos_preventivos p
  where p.entidade_id = app.entidade_atual() and p.ativo and app.pode_ver_veiculo(p.veiculo_id)
  order by p.criado_em
$$;

-- ---------------------------------------------------------------------------
-- Pneus: instalar (troca), sulco, rodízio
-- ---------------------------------------------------------------------------
create function public.instalar_pneu(p_veiculo uuid, p_posicao text, p_fogo text, p_marca text, p_km integer, p_sulco numeric)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_id uuid; v_ultima integer;
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('manutencao'), false) then
    raise exception 'módulo desligado' using errcode = '42501';
  end if;
  perform 1 from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  if not found or not app.pode_mexer_veiculo(p_veiculo) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_posicao is null or length(trim(p_posicao)) = 0 or p_fogo is null or length(trim(p_fogo)) = 0 then
    raise exception 'Informe a posição e o número de fogo do pneu.' using errcode = 'P0001';
  end if;
  if p_sulco is null or p_sulco < 0 or p_sulco > 30 then
    raise exception 'O sulco vai de 0 a 30 mm.' using errcode = 'P0001';
  end if;
  v_ultima := app.ultima_leitura(p_veiculo, app.hoje());
  if p_km is null or p_km < v_ultima then
    raise exception 'O km do veículo não pode ser menor que a última leitura (% km).', v_ultima using errcode = 'P0001';
  end if;
  if exists (select 1 from public.pneus where entidade_id = v_entidade and ativo and numero_fogo = trim(p_fogo)) then
    raise exception 'Este número de fogo já está em um pneu em uso.' using errcode = 'P0001';
  end if;
  -- O pneu antigo da posição sai.
  update public.pneus set ativo = false, removido_em = app.hoje(), km_remocao = p_km, motivo_remocao = 'troca'
  where veiculo_id = p_veiculo and posicao = trim(p_posicao) and ativo;
  insert into public.pneus (entidade_id, veiculo_id, posicao, numero_fogo, marca_medida, km_instalacao, data_instalacao, sulco_mm)
  values (v_entidade, p_veiculo, trim(p_posicao), trim(p_fogo), coalesce(trim(p_marca), ''), p_km, app.hoje(), p_sulco)
  returning id into v_id;
  return v_id;
end
$$;

create function public.medir_sulco(p_pneu uuid, p_sulco numeric) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_p public.pneus;
begin
  select * into v_p from public.pneus where id = p_pneu and entidade_id = app.entidade_atual() and ativo for update;
  if v_p.id is null or not app.pode_mexer_veiculo(v_p.veiculo_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_sulco is null or p_sulco < 0 or p_sulco > v_p.sulco_mm then
    raise exception 'O sulco só diminui: a nova medida não pode passar de % mm.', v_p.sulco_mm using errcode = 'P0001';
  end if;
  update public.pneus set sulco_mm = p_sulco where id = p_pneu;
end
$$;

-- Troca de posição entre dois pneus do mesmo veículo.
create function public.fazer_rodizio(p_a uuid, p_b uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_a public.pneus; v_b public.pneus;
begin
  select * into v_a from public.pneus where id = p_a and entidade_id = app.entidade_atual() and ativo for update;
  select * into v_b from public.pneus where id = p_b and entidade_id = app.entidade_atual() and ativo for update;
  if v_a.id is null or v_b.id is null or not app.pode_mexer_veiculo(v_a.veiculo_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_a.id = v_b.id or v_a.veiculo_id <> v_b.veiculo_id then
    raise exception 'Escolha dois pneus diferentes do mesmo veículo.' using errcode = 'P0001';
  end if;
  update public.pneus set posicao = '~' || left(id::text, 8) where id in (v_a.id, v_b.id);
  update public.pneus set posicao = v_b.posicao where id = v_a.id;
  update public.pneus set posicao = v_a.posicao where id = v_b.id;
end
$$;

-- Pneus em uso com o km de hoje do veículo (para os km rodados).
create function public.pneus_com_km() returns table (id uuid, veiculo_id uuid, posicao text, numero_fogo text, marca_medida text,
  km_instalacao integer, data_instalacao date, sulco_mm numeric, atual integer)
language sql stable security definer set search_path = '' as $$
  select p.id, p.veiculo_id, p.posicao, p.numero_fogo, p.marca_medida, p.km_instalacao, p.data_instalacao, p.sulco_mm,
    app.ultima_leitura(p.veiculo_id, app.hoje())
  from public.pneus p
  where p.entidade_id = app.entidade_atual() and p.ativo and app.pode_ver_veiculo(p.veiculo_id)
  order by p.veiculo_id, p.posicao
$$;

-- ---------------------------------------------------------------------------
-- Veículo substituto
-- ---------------------------------------------------------------------------
create function public.registrar_substituicao(p_parado uuid, p_substituto uuid, p_motivo text, p_inicio date, p_fim date) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_id uuid;
begin
  if v_entidade is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  perform 1 from public.veiculos where id in (p_parado, p_substituto) and entidade_id = v_entidade order by id for update;
  if not app.pode_mexer_veiculo(p_parado) or not app.pode_mexer_veiculo(p_substituto) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_parado = p_substituto then
    raise exception 'O substituto tem de ser outro veículo.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 5 then
    raise exception 'Informe o motivo (ex.: número da ordem de serviço).' using errcode = 'P0001';
  end if;
  if p_inicio is null or (p_fim is not null and p_fim < p_inicio) then
    raise exception 'O fim previsto não pode ser antes do início.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.substituicoes where situacao = 'ativa' and (parado_id in (p_parado, p_substituto) or substituto_id in (p_parado, p_substituto))) then
    raise exception 'Um dos veículos já está em outra substituição ativa.' using errcode = 'P0001';
  end if;
  insert into public.substituicoes (entidade_id, parado_id, substituto_id, motivo, inicio, fim_previsto)
  values (v_entidade, p_parado, p_substituto, trim(p_motivo), p_inicio, p_fim) returning id into v_id;
  return v_id;
end
$$;

create function public.encerrar_substituicao(p_id uuid, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_s public.substituicoes;
begin
  select * into v_s from public.substituicoes where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_s.id is null or not app.pode_mexer_veiculo(v_s.parado_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_s.situacao <> 'ativa' then
    raise exception 'Esta substituição já foi encerrada.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data < v_s.inicio or p_data > app.hoje() then
    raise exception 'A data do fim fica entre o início e hoje.' using errcode = 'P0001';
  end if;
  update public.substituicoes set situacao = 'encerrada', encerrada_em = p_data where id = p_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Tanque próprio: cadastro, entrada, saída, transferência, ajuste, saldos
-- ---------------------------------------------------------------------------
create function app.exigir_tanque_gestor() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('combustivel'), false) or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return v_entidade;
end
$$;

create function public.salvar_tanque(p_nome text, p_local text, p_combustivel text, p_capacidade numeric, p_minimo numeric) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_tanque_gestor(); v_id uuid;
begin
  if p_nome is null or length(trim(p_nome)) < 2 then
    raise exception 'Digite o nome do tanque.' using errcode = 'P0001';
  end if;
  if p_combustivel not in ('G', 'E', 'D') then
    raise exception 'Escolha gasolina, etanol ou diesel.' using errcode = 'P0001';
  end if;
  if p_capacidade is null or p_capacidade <= 0 or coalesce(p_minimo, 0) < 0 or coalesce(p_minimo, 0) > p_capacidade then
    raise exception 'A capacidade tem de ser maior que zero e o mínimo não pode passar dela.' using errcode = 'P0001';
  end if;
  begin
    insert into public.tanques (entidade_id, nome, local, combustivel, capacidade, minimo)
    values (v_entidade, trim(p_nome), coalesce(trim(p_local), ''), p_combustivel, p_capacidade, coalesce(p_minimo, 0)) returning id into v_id;
  exception when unique_violation then
    raise exception 'Já existe um tanque com este nome.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- Trava o tanque e devolve o saldo. Quem chama já conferiu o papel.
create function app.travar_tanque(p_tanque uuid, p_entidade uuid) returns public.tanques
language plpgsql volatile security definer set search_path = '' as $$
declare v_t public.tanques;
begin
  select * into v_t from public.tanques where id = p_tanque and entidade_id = p_entidade and ativo for update;
  if v_t.id is null then
    raise exception 'Escolha um tanque ativo da lista.' using errcode = 'P0001';
  end if;
  return v_t;
end
$$;

create function public.registrar_entrada_tanque(p_tanque uuid, p_data date, p_litros numeric, p_preco numeric, p_nota text, p_empenho text,
  p_fornecedor uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_tanque_gestor(); v_t public.tanques; v_id uuid;
begin
  v_t := app.travar_tanque(p_tanque, v_entidade);
  if p_data is null or p_data > app.hoje() then
    raise exception 'A data da entrega não pode ser depois de hoje.' using errcode = 'P0001';
  end if;
  if p_litros is null or p_litros <= 0 or p_preco is null or p_preco <= 0 then
    raise exception 'Informe os litros e o preço por litro.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.fornecedores f where f.id = p_fornecedor and f.entidade_id = v_entidade and f.ativo) then
    raise exception 'Escolha o fornecedor da lista.' using errcode = 'P0001';
  end if;
  if p_nota is null or length(trim(p_nota)) = 0 then
    raise exception 'Informe o número da nota fiscal.' using errcode = 'P0001';
  end if;
  if app.saldo_tanque(p_tanque) + p_litros > v_t.capacidade then
    raise exception 'Passa da capacidade do tanque (% L). O saldo hoje é % L.', v_t.capacidade, app.saldo_tanque(p_tanque) using errcode = 'P0001';
  end if;
  insert into public.movimentos_tanque (entidade_id, tanque_id, tipo, data, litros, preco_unitario, valor_total, nota_fiscal, empenho, fornecedor_id)
  values (v_entidade, p_tanque, 'entrada', p_data, p_litros, p_preco, round(p_litros * p_preco, 2), trim(p_nota), nullif(trim(coalesce(p_empenho, '')), ''), p_fornecedor)
  returning id into v_id;
  return v_id;
end
$$;

create function public.registrar_saida_tanque(p_tanque uuid, p_veiculo uuid, p_litros numeric, p_odometro integer) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_tanque_gestor(); v_t public.tanques; v_id uuid; v_comb text; v_ultima integer;
begin
  v_t := app.travar_tanque(p_tanque, v_entidade);
  select combustivel into v_comb from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  if v_comb is null then
    raise exception 'Escolha um veículo da lista.' using errcode = 'P0001';
  end if;
  if not (case v_comb
      when 'F' then v_t.combustivel in ('G', 'E') when 'N' then v_t.combustivel = 'G' when 'T' then v_t.combustivel = 'E'
      when 'H' then v_t.combustivel in ('G', 'E') else v_t.combustivel = v_comb end) then
    raise exception 'O combustível do tanque não serve para este veículo.' using errcode = 'P0001';
  end if;
  if p_litros is null or p_litros <= 0 then
    raise exception 'Informe os litros.' using errcode = 'P0001';
  end if;
  if p_litros > app.saldo_tanque(p_tanque) then
    raise exception 'Saldo insuficiente: o tanque tem % L.', app.saldo_tanque(p_tanque) using errcode = 'P0001';
  end if;
  v_ultima := app.ultima_leitura(p_veiculo, app.hoje());
  if p_odometro is null or p_odometro < v_ultima then
    raise exception 'O hodômetro não pode ser menor que a última leitura (% km).', v_ultima using errcode = 'P0001';
  end if;
  insert into public.movimentos_tanque (entidade_id, tanque_id, tipo, data, litros, veiculo_id, odometro)
  values (v_entidade, p_tanque, 'saida', app.hoje(), -p_litros, p_veiculo, p_odometro) returning id into v_id;
  if p_odometro > v_ultima then
    insert into public.leituras (entidade_id, veiculo_id, data, odometro) values (v_entidade, p_veiculo, app.hoje(), p_odometro);
  end if;
  return v_id;
end
$$;

create function public.transferir_tanque(p_origem uuid, p_destino uuid, p_litros numeric) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_tanque_gestor(); v_o public.tanques; v_d public.tanques; v_g uuid := gen_random_uuid();
begin
  if p_origem = p_destino then
    raise exception 'Escolha dois tanques diferentes.' using errcode = 'P0001';
  end if;
  -- Ordem fixa evita travamento cruzado entre duas transferências.
  if p_origem < p_destino then
    v_o := app.travar_tanque(p_origem, v_entidade); v_d := app.travar_tanque(p_destino, v_entidade);
  else
    v_d := app.travar_tanque(p_destino, v_entidade); v_o := app.travar_tanque(p_origem, v_entidade);
  end if;
  if v_o.combustivel <> v_d.combustivel then
    raise exception 'Só se transfere entre tanques do mesmo combustível.' using errcode = 'P0001';
  end if;
  if p_litros is null or p_litros <= 0 then
    raise exception 'Informe os litros.' using errcode = 'P0001';
  end if;
  if p_litros > app.saldo_tanque(p_origem) then
    raise exception 'Saldo insuficiente: o tanque de saída tem % L.', app.saldo_tanque(p_origem) using errcode = 'P0001';
  end if;
  if app.saldo_tanque(p_destino) + p_litros > v_d.capacidade then
    raise exception 'Passa da capacidade do tanque de destino (% L).', v_d.capacidade using errcode = 'P0001';
  end if;
  insert into public.movimentos_tanque (entidade_id, tanque_id, tipo, data, litros, grupo_id)
  values (v_entidade, p_origem, 'transferencia', app.hoje(), -p_litros, v_g), (v_entidade, p_destino, 'transferencia', app.hoje(), p_litros, v_g);
  return v_g;
end
$$;

-- A medição real vira o saldo. Diferença acima de 2% fica marcada para o controle interno.
create function public.ajustar_tanque(p_tanque uuid, p_medicao numeric, p_justificativa text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_tanque_gestor(); v_t public.tanques; v_saldo numeric; v_id uuid;
begin
  v_t := app.travar_tanque(p_tanque, v_entidade);
  v_saldo := app.saldo_tanque(p_tanque);
  if p_medicao is null or p_medicao < 0 or p_medicao > v_t.capacidade then
    raise exception 'A medição vai de 0 até a capacidade do tanque (% L).', v_t.capacidade using errcode = 'P0001';
  end if;
  if p_medicao = v_saldo then
    raise exception 'A medição é igual ao saldo do sistema: não há o que ajustar.' using errcode = 'P0001';
  end if;
  if p_justificativa is null or length(trim(p_justificativa)) < 20 then
    raise exception 'Conte o motivo com pelo menos 20 letras (evaporação, erro de leitura, perda).' using errcode = 'P0001';
  end if;
  insert into public.movimentos_tanque (entidade_id, tanque_id, tipo, data, litros, saldo_medido, acima_de_2pct, justificativa)
  values (v_entidade, p_tanque, 'ajuste', app.hoje(), p_medicao - v_saldo, p_medicao,
    v_saldo > 0 and abs(p_medicao - v_saldo) / v_saldo > 0.02 or v_saldo = 0, trim(p_justificativa))
  returning id into v_id;
  return v_id;
end
$$;

create function public.saldos_tanques() returns table (id uuid, nome text, local text, combustivel text, capacidade numeric, minimo numeric,
  saldo numeric, ativo boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if app.entidade_atual() is null or not coalesce(app.tem_papel('gestor_geral', 'fiscal_contrato', 'controle_interno', 'administrador'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return query
    select t.id, t.nome, t.local, t.combustivel, t.capacidade, t.minimo, app.saldo_tanque(t.id), t.ativo
    from public.tanques t where t.entidade_id = app.entidade_atual() order by t.nome;
end
$$;

-- ---------------------------------------------------------------------------
-- RLS e GRANTs: só leitura direta; escrita pelas funções acima
-- ---------------------------------------------------------------------------
alter table public.planos_preventivos enable row level security;
alter table public.pneus enable row level security;
alter table public.substituicoes enable row level security;
alter table public.tanques enable row level security;
alter table public.movimentos_tanque enable row level security;
grant select on public.planos_preventivos, public.pneus, public.substituicoes, public.tanques, public.movimentos_tanque to authenticated;

create policy planos_le on public.planos_preventivos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_veiculo(veiculo_id));
create policy pneus_le on public.pneus for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_veiculo(veiculo_id));
create policy substituicoes_le on public.substituicoes for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (app.pode_ver_veiculo(parado_id) or app.pode_ver_veiculo(substituto_id)));
create policy tanques_le on public.tanques for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('gestor_geral', 'fiscal_contrato', 'controle_interno', 'administrador')));
create policy movimentos_tanque_le on public.movimentos_tanque for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('gestor_geral', 'fiscal_contrato', 'controle_interno', 'administrador')));

revoke execute on function app.movimento_imutavel(), app.saldo_tanque(uuid), app.exigir_tanque_gestor(), app.travar_tanque(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.salvar_plano(uuid, text, text, integer, date, integer), public.registrar_revisao(uuid, date, integer),
  public.atualizar_horimetro(uuid, integer), public.desligar_plano(uuid), public.planos_com_leitura(),
  public.instalar_pneu(uuid, text, text, text, integer, numeric), public.medir_sulco(uuid, numeric), public.fazer_rodizio(uuid, uuid),
  public.pneus_com_km(), public.registrar_substituicao(uuid, uuid, text, date, date), public.encerrar_substituicao(uuid, date),
  public.salvar_tanque(text, text, text, numeric, numeric),
  public.registrar_entrada_tanque(uuid, date, numeric, numeric, text, text, uuid),
  public.registrar_saida_tanque(uuid, uuid, numeric, integer), public.transferir_tanque(uuid, uuid, numeric),
  public.ajustar_tanque(uuid, numeric, text), public.saldos_tanques()
  from public, anon, authenticated;
grant execute on function public.salvar_plano(uuid, text, text, integer, date, integer), public.registrar_revisao(uuid, date, integer),
  public.atualizar_horimetro(uuid, integer), public.desligar_plano(uuid), public.planos_com_leitura(),
  public.instalar_pneu(uuid, text, text, text, integer, numeric), public.medir_sulco(uuid, numeric), public.fazer_rodizio(uuid, uuid),
  public.pneus_com_km(), public.registrar_substituicao(uuid, uuid, text, date, date), public.encerrar_substituicao(uuid, date),
  public.salvar_tanque(text, text, text, numeric, numeric),
  public.registrar_entrada_tanque(uuid, date, numeric, numeric, text, text, uuid),
  public.registrar_saida_tanque(uuid, uuid, numeric, integer), public.transferir_tanque(uuid, uuid, numeric),
  public.ajustar_tanque(uuid, numeric, text), public.saldos_tanques()
  to authenticated;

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
           'planos_preventivos', 'pneus', 'substituicoes', 'tanques', 'movimentos_tanque']));
