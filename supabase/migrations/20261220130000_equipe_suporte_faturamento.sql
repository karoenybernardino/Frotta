-- Etapa 8g: área da equipe FROTTA. Suporte ao vivo (E04, T113), envios ao SIM (E05), painel (E06),
-- faturamento (E07) e comunicados (E10). Escrita só por função; tabela só dá SELECT a authenticated.

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table public.chamados (
  id uuid primary key default gen_random_uuid(),
  numero integer generated always as identity,
  entidade_id uuid not null references public.entidades (id),
  tema text not null check (tema in ('sim', 'acesso', 'frota', 'combustivel', 'manutencao', 'multas', 'relatorios', 'outro')),
  urgencia text not null default 'normal' check (urgencia in ('normal', 'alta', 'parado')),
  assunto text not null check (length(trim(assunto)) between 3 and 120),
  situacao text not null default 'aberto' check (situacao in ('aberto', 'respondido', 'encerrado')),
  aberto_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  encerrado_em timestamptz,
  encerrado_por uuid,
  solucao text check (length(trim(solucao)) between 3 and 500),
  unique (id, entidade_id),
  check ((situacao = 'encerrado') = (encerrado_em is not null and solucao is not null))
);
create index chamados_entidade_idx on public.chamados (entidade_id, atualizado_em desc);
create index chamados_situacao_idx on public.chamados (situacao, atualizado_em desc);

create table public.chamado_mensagens (
  id uuid primary key default gen_random_uuid(),
  chamado_id uuid not null,
  entidade_id uuid not null references public.entidades (id),
  autor_id uuid not null default auth.uid(),
  da_equipe boolean not null,
  texto text not null check (length(trim(texto)) between 1 and 2000),
  criado_em timestamptz not null default now(),
  foreign key (chamado_id, entidade_id) references public.chamados (id, entidade_id)
);
create index chamado_mensagens_idx on public.chamado_mensagens (chamado_id, criado_em);

-- A equipe pede; só o administrador do cliente abre o acesso (autorizacoes_suporte).
create table public.pedidos_acesso (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  chamado_id uuid,
  motivo text not null check (length(trim(motivo)) between 3 and 300),
  horas integer not null check (horas in (1, 4, 24)),
  pedido_por uuid not null default auth.uid(),
  situacao text not null default 'pendente' check (situacao in ('pendente', 'autorizado', 'recusado', 'cancelado')),
  criado_em timestamptz not null default now(),
  decidido_em timestamptz,
  decidido_por uuid,
  foreign key (chamado_id, entidade_id) references public.chamados (id, entidade_id),
  check ((situacao = 'pendente') = (decidido_em is null))
);
create index pedidos_acesso_idx on public.pedidos_acesso (entidade_id, situacao, criado_em desc);

create table public.comunicados (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(trim(titulo)) between 3 and 120),
  tipo text not null check (tipo in ('manutencao', 'novidade', 'sim', 'cobranca', 'outro')),
  mensagem text not null check (length(trim(mensagem)) between 10 and 2000),
  para_entidade_id uuid references public.entidades (id),
  enviado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now()
);

-- Uma linha por cliente que recebeu; "lido por" é a primeira pessoa daquele cliente que abriu.
create table public.comunicado_leituras (
  id uuid primary key default gen_random_uuid(),
  comunicado_id uuid not null references public.comunicados (id),
  entidade_id uuid not null references public.entidades (id),
  lido_em timestamptz,
  lido_por uuid,
  unique (comunicado_id, entidade_id),
  check ((lido_em is null) = (lido_por is null))
);
create index comunicado_leituras_idx on public.comunicado_leituras (entidade_id, lido_em);

create table public.faturas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  competencia integer not null check (competencia between 202001 and 210012 and competencia % 100 between 1 and 12),
  nota_fiscal text not null check (length(trim(nota_fiscal)) between 1 and 40),
  valor numeric(12, 2) not null check (valor > 0),
  vencimento date not null,
  situacao text not null default 'aberta' check (situacao in ('aberta', 'paga', 'cancelada')),
  recebido_em date,
  recebido_por uuid,
  cancelado_motivo text check (length(trim(cancelado_motivo)) between 10 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check ((situacao = 'paga') = (recebido_em is not null and recebido_por is not null)),
  check ((situacao = 'cancelada') = (cancelado_motivo is not null))
);
create unique index faturas_mes_ativa on public.faturas (entidade_id, competencia) where situacao <> 'cancelada';
create index faturas_situacao_idx on public.faturas (situacao, vencimento);

-- ---------------------------------------------------------------------------
-- Trilha de auditoria (texto livre fica fora)
-- ---------------------------------------------------------------------------
create trigger auditar after insert or update on public.chamados for each row execute function app.auditar_sem('assunto', 'solucao');
create trigger auditar after insert or update on public.chamado_mensagens for each row execute function app.auditar_sem('texto');
create trigger auditar after insert or update on public.pedidos_acesso for each row execute function app.auditar_sem('motivo');
create trigger auditar after insert or update on public.comunicados for each row execute function app.auditar_sem('mensagem');
create trigger auditar after insert or update on public.comunicado_leituras for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.faturas for each row execute function app.auditar_sem('cancelado_motivo');

-- ---------------------------------------------------------------------------
-- Apoio às políticas
-- ---------------------------------------------------------------------------
-- Cliente vê o chamado que abriu; o administrador do cliente vê todos os da entidade.
create function app.ve_chamado(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.chamados c
    where c.id = p_id and (
      (select app.eh_equipe())
      or (c.entidade_id = app.entidade_atual() and (c.aberto_por = auth.uid() or app.tem_papel('administrador')))
    )
  )
$$;

create function app.e_meu_comunicado(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.comunicado_leituras l
    where l.comunicado_id = p_id and l.entidade_id = app.entidade_atual()
  )
$$;

-- ---------------------------------------------------------------------------
-- Suporte: chamados e conversa
-- ---------------------------------------------------------------------------
create function public.abrir_chamado(p_tema text, p_urgencia text, p_assunto text, p_texto text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_id uuid;
begin
  if v_entidade is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  insert into public.chamados (entidade_id, tema, urgencia, assunto)
  values (v_entidade, p_tema, p_urgencia, trim(p_assunto)) returning id into v_id;
  insert into public.chamado_mensagens (chamado_id, entidade_id, da_equipe, texto) values (v_id, v_entidade, false, trim(p_texto));
  return v_id;
end
$$;

create function public.enviar_mensagem(p_chamado uuid, p_texto text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_c public.chamados; v_equipe boolean := app.eh_equipe();
begin
  if v_equipe then
    perform app.exigir_equipe('administrador', 'implantacao', 'suporte');
  end if;
  if not app.ve_chamado(p_chamado) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_c from public.chamados where id = p_chamado for update;
  if v_c.situacao = 'encerrado' then
    raise exception 'Este chamado já foi encerrado. Abra um chamado novo.' using errcode = 'P0001';
  end if;
  insert into public.chamado_mensagens (chamado_id, entidade_id, da_equipe, texto)
  values (p_chamado, v_c.entidade_id, v_equipe, trim(p_texto));
  update public.chamados set situacao = case when v_equipe then 'respondido' else 'aberto' end, atualizado_em = now()
  where id = p_chamado;
end
$$;

create function public.encerrar_chamado(p_id uuid, p_solucao text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if app.eh_equipe() then
    perform app.exigir_equipe('administrador', 'implantacao', 'suporte');
  elsif not exists (select 1 from public.chamados c where c.id = p_id and c.aberto_por = auth.uid()) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if not app.ve_chamado(p_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.chamados set situacao = 'encerrado', encerrado_em = now(), encerrado_por = auth.uid(), solucao = trim(p_solucao), atualizado_em = now()
  where id = p_id and situacao <> 'encerrado';
  if not found then
    raise exception 'Este chamado já foi encerrado.' using errcode = 'P0001';
  end if;
end
$$;

-- Pedido de acesso ao ambiente: nada abre até o administrador do cliente autorizar.
create function public.pedir_acesso_suporte(p_chamado uuid, p_motivo text, p_horas int) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid; v_id uuid;
begin
  perform app.exigir_equipe('administrador', 'implantacao', 'suporte');
  select entidade_id into v_entidade from public.chamados where id = p_chamado and situacao <> 'encerrado';
  if v_entidade is null then
    raise exception 'Escolha um chamado aberto.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.pedidos_acesso where chamado_id = p_chamado and situacao = 'pendente') then
    raise exception 'Já existe um pedido esperando resposta neste chamado.' using errcode = 'P0001';
  end if;
  insert into public.pedidos_acesso (entidade_id, chamado_id, motivo, horas) values (v_entidade, p_chamado, trim(p_motivo), p_horas)
  returning id into v_id;
  return v_id;
end
$$;

create function public.decidir_acesso_suporte(p_id uuid, p_autoriza boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_p public.pedidos_acesso;
begin
  if v_entidade is null or not app.tem_papel('administrador') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_p from public.pedidos_acesso where id = p_id and entidade_id = v_entidade and situacao = 'pendente' for update;
  if not found then
    raise exception 'Este pedido já foi respondido ou não existe.' using errcode = 'P0001';
  end if;
  update public.pedidos_acesso set situacao = case when p_autoriza then 'autorizado' else 'recusado' end,
    decidido_em = now(), decidido_por = auth.uid() where id = p_id;
  if p_autoriza then
    insert into public.autorizacoes_suporte (entidade_id, motivo, expira_em)
    values (v_entidade, v_p.motivo, now() + make_interval(hours => v_p.horas));
  end if;
end
$$;

create function public.cancelar_pedido_acesso(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.exigir_equipe('administrador', 'implantacao', 'suporte');
  update public.pedidos_acesso set situacao = 'cancelado', decidido_em = now(), decidido_por = auth.uid()
  where id = p_id and situacao = 'pendente';
  if not found then
    raise exception 'Este pedido já foi respondido.' using errcode = 'P0001';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Comunicados
-- ---------------------------------------------------------------------------
create function public.enviar_comunicado(p_titulo text, p_tipo text, p_mensagem text, p_entidade uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform app.exigir_equipe();
  if p_entidade is not null and not exists (select 1 from public.entidades where id = p_entidade) then
    raise exception 'Escolha um cliente da lista.' using errcode = 'P0001';
  end if;
  insert into public.comunicados (titulo, tipo, mensagem, para_entidade_id)
  values (trim(p_titulo), p_tipo, trim(p_mensagem), p_entidade) returning id into v_id;
  insert into public.comunicado_leituras (comunicado_id, entidade_id)
  select v_id, e.id from public.entidades e
  where (p_entidade is null and e.situacao = 'ativa') or e.id = p_entidade;
  return v_id;
end
$$;

create function public.marcar_comunicado_lido(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.comunicado_leituras set lido_em = now(), lido_por = auth.uid()
  where comunicado_id = p_id and entidade_id = v_entidade and lido_em is null;
end
$$;

-- ---------------------------------------------------------------------------
-- Faturamento
-- ---------------------------------------------------------------------------
create function public.emitir_fatura(p_entidade uuid, p_competencia int, p_nota text, p_valor numeric, p_vencimento date) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform app.exigir_equipe('administrador', 'financeiro');
  if not exists (select 1 from public.entidades where id = p_entidade) then
    raise exception 'Escolha um cliente da lista.' using errcode = 'P0001';
  end if;
  begin
    insert into public.faturas (entidade_id, competencia, nota_fiscal, valor, vencimento)
    values (p_entidade, p_competencia, trim(p_nota), p_valor, p_vencimento) returning id into v_id;
  exception when unique_violation then
    raise exception 'Este cliente já tem fatura para esta competência.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

create function public.registrar_recebimento(p_id uuid, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.exigir_equipe('administrador', 'financeiro');
  if p_data is null or p_data > (now() at time zone 'America/Fortaleza')::date then
    raise exception 'A data do recebimento não pode ser futura.' using errcode = 'P0001';
  end if;
  update public.faturas set situacao = 'paga', recebido_em = p_data, recebido_por = auth.uid()
  where id = p_id and situacao = 'aberta';
  if not found then
    raise exception 'Esta fatura não está aberta.' using errcode = 'P0001';
  end if;
end
$$;

create function public.cancelar_fatura(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.exigir_equipe('administrador', 'financeiro');
  update public.faturas set situacao = 'cancelada', cancelado_motivo = trim(p_motivo)
  where id = p_id and situacao = 'aberta';
  if not found then
    raise exception 'Esta fatura não está aberta.' using errcode = 'P0001';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Envios ao SIM e painel: só situação e contagem, nunca o conteúdo do cliente
-- ---------------------------------------------------------------------------
create function public.envios_por_cliente(p_referencia int) returns table (entidade_id uuid, nome text, situacao text, entregue_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.exigir_equipe();
  return query
    select e.id, e.nome, f.situacao, f.entregue_em
    from public.entidades e
    left join public.fechamentos f on f.entidade_id = e.id and f.referencia = p_referencia and f.situacao <> 'reaberto'
    where e.situacao = 'ativa'
    order by e.nome;
end
$$;

create function public.painel_equipe() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_hoje date := (now() at time zone 'America/Fortaleza')::date;
begin
  perform app.exigir_equipe();
  return jsonb_build_object(
    'clientes_ativos', (select count(*) from public.entidades where situacao = 'ativa'),
    'veiculos', (select count(*) from public.veiculos),
    'chamados_abertos', (select count(*) from public.chamados where situacao <> 'encerrado'),
    'faturas_atrasadas', (select count(*) from public.faturas where situacao = 'aberta' and vencimento < v_hoje),
    'recebido_mes', (select coalesce(sum(valor), 0) from public.faturas
                     where situacao = 'paga' and date_trunc('month', recebido_em) = date_trunc('month', v_hoje)),
    'a_vencer', (select coalesce(sum(valor), 0) from public.faturas where situacao = 'aberta' and vencimento >= v_hoje));
end
$$;

-- ---------------------------------------------------------------------------
-- RLS e GRANTs
-- ---------------------------------------------------------------------------
alter table public.chamados enable row level security;
alter table public.chamado_mensagens enable row level security;
alter table public.pedidos_acesso enable row level security;
alter table public.comunicados enable row level security;
alter table public.comunicado_leituras enable row level security;
alter table public.faturas enable row level security;

grant select on public.chamados, public.chamado_mensagens, public.pedidos_acesso, public.comunicados,
  public.comunicado_leituras, public.faturas to authenticated;

create policy chamados_le on public.chamados for select to authenticated using (app.ve_chamado(id));
create policy chamado_mensagens_le on public.chamado_mensagens for select to authenticated using (app.ve_chamado(chamado_id));
create policy pedidos_acesso_le on public.pedidos_acesso for select to authenticated
  using ((select app.eh_equipe()) or (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador'))));
create policy comunicados_le on public.comunicados for select to authenticated
  using ((select app.eh_equipe()) or app.e_meu_comunicado(id));
create policy comunicado_leituras_le on public.comunicado_leituras for select to authenticated
  using ((select app.eh_equipe()) or entidade_id = (select app.entidade_atual()));
create policy faturas_le on public.faturas for select to authenticated using ((select app.eh_equipe('administrador', 'financeiro')));

grant execute on function app.ve_chamado(uuid), app.e_meu_comunicado(uuid) to authenticated;
revoke execute on function public.abrir_chamado(text, text, text, text), public.enviar_mensagem(uuid, text),
  public.encerrar_chamado(uuid, text), public.pedir_acesso_suporte(uuid, text, int), public.decidir_acesso_suporte(uuid, boolean),
  public.cancelar_pedido_acesso(uuid), public.enviar_comunicado(text, text, text, uuid), public.marcar_comunicado_lido(uuid),
  public.emitir_fatura(uuid, int, text, numeric, date), public.registrar_recebimento(uuid, date), public.cancelar_fatura(uuid, text),
  public.envios_por_cliente(int), public.painel_equipe() from public, anon, authenticated;
grant execute on function public.abrir_chamado(text, text, text, text), public.enviar_mensagem(uuid, text),
  public.encerrar_chamado(uuid, text), public.pedir_acesso_suporte(uuid, text, int), public.decidir_acesso_suporte(uuid, boolean),
  public.cancelar_pedido_acesso(uuid), public.enviar_comunicado(text, text, text, uuid), public.marcar_comunicado_lido(uuid),
  public.emitir_fatura(uuid, int, text, numeric, date), public.registrar_recebimento(uuid, date), public.cancelar_fatura(uuid, text),
  public.envios_por_cliente(int), public.painel_equipe() to authenticated;
