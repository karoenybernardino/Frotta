-- Etapa 8f: caixa de entrada (pedidos entre pessoas e secretarias) e assinatura com a senha do FROTTA.
-- Plano: docs/fases/etapa-8f-caixa-e-assinatura.md. Prova: supabase/tests/caixa_assinatura.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta tabelas e funções.

-- ---------------------------------------------------------------------------
-- Caixa de entrada
-- ---------------------------------------------------------------------------
create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  ano integer not null check (ano between 2020 and 2100),
  numero integer not null check (numero > 0),
  tipo text not null check (tipo in ('compra', 'servico', 'informacao', 'documento')),
  assunto text not null check (length(trim(assunto)) between 3 and 120),
  detalhes text not null check (length(trim(detalhes)) between 10 and 1000),
  prioridade text not null default 'normal' check (prioridade in ('normal', 'alta', 'urgente')),
  prazo date,
  precisa_ate date,
  veiculo_id uuid,
  de_id uuid not null default auth.uid(),
  para_id uuid,
  para_unidade_id uuid,
  situacao text not null default 'novo' check (situacao in ('novo', 'em_analise', 'despachado', 'devolvido', 'concluido')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (entidade_id, ano, numero),
  unique (id, entidade_id),
  check (para_id is not null or para_unidade_id is not null),
  foreign key (de_id, entidade_id) references public.usuarios (id, entidade_id),
  foreign key (para_id, entidade_id) references public.usuarios (id, entidade_id),
  foreign key (para_unidade_id, entidade_id) references public.unidades (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id)
);
create index pedidos_entidade_idx on public.pedidos (entidade_id, atualizado_em desc);
create index pedidos_de_idx on public.pedidos (de_id);
create index pedidos_para_idx on public.pedidos (para_id);
create index pedidos_unidade_idx on public.pedidos (para_unidade_id);
create index pedidos_veiculo_idx on public.pedidos (veiculo_id);

create table public.pedido_movimentos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  pedido_id uuid not null,
  acao text not null check (acao in ('enviado', 'analisando', 'despachado', 'devolvido', 'concluido')),
  de_id uuid not null default auth.uid(),
  para_id uuid,
  comentario text check (length(trim(comentario)) between 1 and 500),
  criado_em timestamptz not null default now(),
  foreign key (pedido_id, entidade_id) references public.pedidos (id, entidade_id),
  foreign key (de_id, entidade_id) references public.usuarios (id, entidade_id),
  foreign key (para_id, entidade_id) references public.usuarios (id, entidade_id)
);
create index pedido_movimentos_pedido_idx on public.pedido_movimentos (pedido_id, criado_em);
create index pedido_movimentos_de_idx on public.pedido_movimentos (de_id);
create index pedido_movimentos_para_idx on public.pedido_movimentos (para_id);

create trigger auditar after insert or update on public.pedidos for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.pedido_movimentos for each row execute function app.auditar_sem();

-- Quem recebe: a pessoa escolhida ou, se foi para a secretaria, quem tem vínculo ativo nela.
create function app.recebe_pedido(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pedidos p
    where p.id = p_id and p.entidade_id = app.entidade_atual() and p.situacao <> 'concluido'
      and (p.para_id = auth.uid()
           or (p.para_id is null and exists (
                 select 1 from public.vinculos v
                 where v.usuario_id = auth.uid() and v.ativo and v.unidade_id = p.para_unidade_id and v.entidade_id = p.entidade_id))))
$$;

-- Lê quem enviou, quem recebe, o gestor geral e o controle interno.
create function app.pode_ver_pedido(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pedidos p
    where p.id = p_id and p.entidade_id = app.entidade_atual()
      and (p.de_id = auth.uid() or p.para_id = auth.uid() or app.tem_papel('gestor_geral', 'controle_interno')
           or exists (select 1 from public.vinculos v
                      where v.usuario_id = auth.uid() and v.ativo and v.unidade_id = p.para_unidade_id and v.entidade_id = p.entidade_id)))
$$;
grant execute on function app.recebe_pedido(uuid), app.pode_ver_pedido(uuid) to authenticated;

create function public.enviar_pedido(
  p_tipo text, p_para uuid, p_unidade uuid, p_assunto text, p_prioridade text, p_prazo date, p_veiculo uuid, p_detalhes text, p_precisa_ate date
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_ano integer := extract(year from now() at time zone 'America/Fortaleza')::integer;
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
  v_id uuid;
begin
  if v_entidade is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if (p_para is null) = (p_unidade is null) then
    raise exception 'Escolha uma pessoa ou uma secretaria para receber.' using errcode = 'P0001';
  end if;
  if p_para is not null and (p_para = auth.uid()
      or not exists (select 1 from public.usuarios u where u.id = p_para and u.entidade_id = v_entidade and u.ativo)) then
    raise exception 'Escolha outra pessoa para receber: não dá para enviar para si mesmo.' using errcode = 'P0001';
  end if;
  if p_unidade is not null and not exists (
      select 1 from public.vinculos v where v.unidade_id = p_unidade and v.entidade_id = v_entidade and v.ativo) then
    raise exception 'Esta secretaria ainda não tem ninguém para receber. Envie para uma pessoa.' using errcode = 'P0001';
  end if;
  if p_prazo is not null and p_prazo < v_hoje then
    raise exception 'O prazo não pode ser de ontem ou antes.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_entidade::text || 'pedido', 0));
  begin
    insert into public.pedidos (entidade_id, ano, numero, tipo, assunto, detalhes, prioridade, prazo, precisa_ate, veiculo_id, para_id, para_unidade_id)
    values (v_entidade, v_ano,
      coalesce((select max(x.numero) from public.pedidos x where x.entidade_id = v_entidade and x.ano = v_ano), 0) + 1,
      p_tipo, trim(p_assunto), trim(p_detalhes), coalesce(p_prioridade, 'normal'), p_prazo, p_precisa_ate, p_veiculo, p_para, p_unidade)
    returning id into v_id;
  exception when check_violation or foreign_key_violation or not_null_violation then
    raise exception 'Confira os dados do pedido: algum campo está fora do formato.' using errcode = 'P0001';
  end;
  insert into public.pedido_movimentos (entidade_id, pedido_id, acao, para_id) values (v_entidade, v_id, 'enviado', p_para);
  return v_id;
end
$$;

-- Quem recebe: analisar, despachar, devolver ou concluir. Nada se apaga; cada passo fica no histórico.
create function public.tratar_pedido(p_id uuid, p_acao text, p_para uuid, p_comentario text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_p public.pedidos;
  v_c text := nullif(trim(coalesce(p_comentario, '')), '');
begin
  select * into v_p from public.pedidos where id = p_id and entidade_id = v_entidade for update;
  if v_p.id is null or not app.recebe_pedido(p_id) then
    if v_p.id is not null and v_p.situacao = 'concluido' and app.pode_ver_pedido(p_id) then
      raise exception 'Este pedido já foi concluído.' using errcode = 'P0001';
    end if;
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_acao = 'analisar' then
    update public.pedidos set situacao = 'em_analise', para_id = auth.uid(), atualizado_em = now() where id = p_id;
    insert into public.pedido_movimentos (entidade_id, pedido_id, acao, para_id, comentario) values (v_entidade, p_id, 'analisando', auth.uid(), v_c);
  elsif p_acao = 'despachar' then
    if p_para is null or p_para = auth.uid()
       or not exists (select 1 from public.usuarios u where u.id = p_para and u.entidade_id = v_entidade and u.ativo) then
      raise exception 'Escolha outra pessoa para despachar.' using errcode = 'P0001';
    end if;
    update public.pedidos set situacao = 'despachado', para_id = p_para, para_unidade_id = null, atualizado_em = now() where id = p_id;
    insert into public.pedido_movimentos (entidade_id, pedido_id, acao, para_id, comentario) values (v_entidade, p_id, 'despachado', p_para, v_c);
  elsif p_acao in ('devolver', 'concluir') then
    if v_c is null or length(v_c) < 5 then
      raise exception 'Escreva um comentário (pelo menos 5 letras).' using errcode = 'P0001';
    end if;
    if p_acao = 'devolver' then
      update public.pedidos set situacao = 'devolvido', para_id = de_id, de_id = auth.uid(), para_unidade_id = null, atualizado_em = now() where id = p_id;
      insert into public.pedido_movimentos (entidade_id, pedido_id, acao, para_id, comentario) values (v_entidade, p_id, 'devolvido', v_p.de_id, v_c);
    else
      update public.pedidos set situacao = 'concluido', atualizado_em = now() where id = p_id;
      insert into public.pedido_movimentos (entidade_id, pedido_id, acao, comentario) values (v_entidade, p_id, 'concluido', v_c);
    end if;
  else
    raise exception 'Escolha o que fazer com o pedido.' using errcode = 'P0001';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Assinatura
-- ---------------------------------------------------------------------------
create table public.assinaturas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  documento_id uuid not null references public.documentos (id),
  pedida_por uuid not null default auth.uid(),
  assinante_id uuid not null,
  prazo date,
  recado text check (length(trim(recado)) between 1 and 300),
  situacao text not null default 'pendente' check (situacao in ('pendente', 'assinada', 'recusada', 'cancelada')),
  cargo text check (length(trim(cargo)) between 2 and 80),
  assinada_em timestamptz,
  ip inet,
  aparelho text check (length(aparelho) <= 300),
  codigo text unique check (codigo ~ '^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$'),
  recusa_motivo text check (length(trim(recusa_motivo)) between 10 and 300),
  criado_em timestamptz not null default now(),
  check ((situacao = 'assinada') = (assinada_em is not null and codigo is not null and cargo is not null)),
  check ((situacao = 'recusada') = (recusa_motivo is not null)),
  foreign key (pedida_por, entidade_id) references public.usuarios (id, entidade_id),
  foreign key (assinante_id, entidade_id) references public.usuarios (id, entidade_id)
);
create unique index assinaturas_ativa on public.assinaturas (documento_id, assinante_id) where situacao in ('pendente', 'assinada');
create index assinaturas_assinante_idx on public.assinaturas (assinante_id, situacao);
create index assinaturas_pedida_idx on public.assinaturas (pedida_por);
create index assinaturas_entidade_idx on public.assinaturas (entidade_id, criado_em desc);

create trigger auditar after insert or update on public.assinaturas for each row execute function app.auditar_sem();

create function public.pedir_assinatura(p_documento uuid, p_assinantes uuid[], p_prazo date, p_recado text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
  v_a uuid;
begin
  if v_entidade is null or not exists (
      select 1 from public.documentos d
      where d.id = p_documento and d.entidade_id = v_entidade and d.caminho is not null and d.cancelado_em is null
        and app.pode_ver_anexo(d.dono_tipo, d.dono_id, d.tipo)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_assinantes is null or cardinality(p_assinantes) not between 1 and 10 then
    raise exception 'Escolha de 1 a 10 pessoas para assinar.' using errcode = 'P0001';
  end if;
  if p_prazo is not null and p_prazo < v_hoje then
    raise exception 'O prazo não pode ser de ontem ou antes.' using errcode = 'P0001';
  end if;
  foreach v_a in array (select array_agg(distinct x) from unnest(p_assinantes) x) loop
    if not exists (select 1 from public.usuarios u where u.id = v_a and u.entidade_id = v_entidade and u.ativo) then
      raise exception 'Escolha só pessoas ativas desta entidade.' using errcode = 'P0001';
    end if;
    begin
      insert into public.assinaturas (entidade_id, documento_id, assinante_id, prazo, recado)
      values (v_entidade, p_documento, v_a, p_prazo, nullif(trim(coalesce(p_recado, '')), ''));
    exception when unique_violation then
      raise exception 'Este documento já foi pedido a uma das pessoas escolhidas.' using errcode = 'P0001';
    end;
  end loop;
end
$$;

-- Só o servidor chama esta função, depois de conferir a senha da pessoa. Não é concedida a authenticated.
create function public.assinar_documento(p_id uuid, p_usuario uuid, p_cargo text, p_ip inet, p_aparelho text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_a public.assinaturas;
  v_hex text := upper(replace(gen_random_uuid()::text, '-', ''));
  v_codigo text := substr(v_hex, 1, 4) || '-' || substr(v_hex, 5, 4) || '-' || substr(v_hex, 9, 4);
begin
  select * into v_a from public.assinaturas where id = p_id for update;
  if v_a.id is null or v_a.assinante_id <> p_usuario then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_a.situacao <> 'pendente' then
    raise exception 'Esta assinatura já foi feita, recusada ou cancelada.' using errcode = 'P0001';
  end if;
  if v_a.prazo is not null and v_a.prazo < (now() at time zone 'America/Fortaleza')::date then
    raise exception 'O prazo desta assinatura acabou. Peça de novo.' using errcode = 'P0001';
  end if;
  if p_cargo is null or length(trim(p_cargo)) < 2 then
    raise exception 'Informe o seu cargo.' using errcode = 'P0001';
  end if;
  update public.assinaturas
  set situacao = 'assinada', cargo = trim(p_cargo), assinada_em = now(), ip = p_ip, aparelho = left(p_aparelho, 300), codigo = v_codigo
  where id = p_id;
  return v_codigo;
end
$$;

create function public.recusar_assinatura(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_a public.assinaturas;
begin
  select * into v_a from public.assinaturas where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_a.id is null or v_a.assinante_id <> auth.uid() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_a.situacao <> 'pendente' then
    raise exception 'Esta assinatura já foi feita, recusada ou cancelada.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.assinaturas set situacao = 'recusada', recusa_motivo = trim(p_motivo) where id = p_id;
end
$$;

create function public.cancelar_assinatura(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_a public.assinaturas;
begin
  select * into v_a from public.assinaturas where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_a.id is null or v_a.pedida_por <> auth.uid() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_a.situacao <> 'pendente' then
    raise exception 'Só se cancela pedido que ainda espera a assinatura.' using errcode = 'P0001';
  end if;
  update public.assinaturas set situacao = 'cancelada' where id = p_id;
end
$$;

-- Conferência pública (W04): o código impresso no documento (ou o da assinatura) mostra quem assinou.
create function public.conferir_assinatura(p_codigo text)
returns table (titulo text, protocolo text, versao integer, emitido_em timestamptz, sha256 text, assinante text, cargo text, assinada_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.titulo, d.protocolo, d.versao, d.criado_em, d.sha256, u.nome, a.cargo, a.assinada_em
  from public.documentos d
  left join public.assinaturas a on a.documento_id = d.id and a.situacao = 'assinada'
  left join public.usuarios u on u.id = a.assinante_id
  where d.cancelado_em is null and d.caminho is not null
    and (d.codigo = upper(trim(p_codigo)) or exists (
          select 1 from public.assinaturas x where x.documento_id = d.id and x.codigo = upper(trim(p_codigo)) and x.situacao = 'assinada'))
  order by a.assinada_em
$$;

-- O número do atalho da caixa: pedidos que esperam esta pessoa (ou a secretaria dela).
create function public.contagem_caixa() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.pedidos p where p.entidade_id = app.entidade_atual() and app.recebe_pedido(p.id)
$$;
revoke execute on function public.contagem_caixa() from public, anon;
grant execute on function public.contagem_caixa() to authenticated;

-- ---------------------------------------------------------------------------
-- Permissões e RLS
-- ---------------------------------------------------------------------------
revoke execute on function public.enviar_pedido(text, uuid, uuid, text, text, date, uuid, text, date), public.tratar_pedido(uuid, text, uuid, text),
  public.pedir_assinatura(uuid, uuid[], date, text), public.recusar_assinatura(uuid, text), public.cancelar_assinatura(uuid) from public, anon;
grant execute on function public.enviar_pedido(text, uuid, uuid, text, text, date, uuid, text, date), public.tratar_pedido(uuid, text, uuid, text),
  public.pedir_assinatura(uuid, uuid[], date, text), public.recusar_assinatura(uuid, text), public.cancelar_assinatura(uuid) to authenticated;
revoke execute on function public.assinar_documento(uuid, uuid, text, inet, text) from public, anon, authenticated;
grant execute on function public.assinar_documento(uuid, uuid, text, inet, text) to service_role;
revoke execute on function public.conferir_assinatura(text) from public;
grant execute on function public.conferir_assinatura(text) to anon, authenticated;

alter table public.pedidos enable row level security;
alter table public.pedido_movimentos enable row level security;
alter table public.assinaturas enable row level security;
grant select on public.pedidos, public.pedido_movimentos, public.assinaturas to authenticated;

create policy pedidos_le on public.pedidos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_pedido(id));
create policy pedido_movimentos_le on public.pedido_movimentos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_pedido(pedido_id));
create policy assinaturas_le on public.assinaturas for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (assinante_id = (select auth.uid()) or pedida_por = (select auth.uid()) or (select app.tem_papel('gestor_geral', 'controle_interno'))));

-- A trilha do gestor: já com as tabelas da 8f e da 8g, que andam em paralelo (a última a entrar não apaga as outras).
alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos', 'fechamentos', 'pacotes_sim', 'correcoes_sim',
           'alertas_tratados',
           -- 8a
           'condutores', 'transferencias', 'solicitacoes', 'agendamentos', 'viagens',
           -- 8f
           'pedidos', 'pedido_movimentos', 'assinaturas',
           -- 8g
           'chamados', 'chamado_mensagens', 'comunicado_leituras']));

-- ---------------------------------------------------------------------------
-- Anexos: gancho para donos novos. Os antigos respondem como antes; um dono novo
-- cria app.anexo_ve_<dono>(uuid, text) e app.anexo_pode_<dono>(uuid). Assim cada parte
-- da etapa 8 não reescreve estas duas funções (a 8f e a 8g trazem o mesmo texto).
-- ---------------------------------------------------------------------------
create or replace function app.pode_ver_anexo(p_dono_tipo text, p_dono_id uuid, p_categoria text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_ok boolean;
begin
  if p_dono_tipo in ('entidade', 'fornecedor', 'veiculo', 'locacao', 'cessao', 'destinacao', 'baixa', 'abastecimento',
                     'ordem_servico', 'correcao', 'fechamento') then
    return coalesce(case p_dono_tipo
      when 'entidade' then p_dono_id = app.entidade_atual()
        and (p_categoria in ('brasao', 'cabecalho', 'rodape') or app.tem_papel('administrador', 'controle_interno'))
      when 'fornecedor' then app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')
        and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
      when 'veiculo' then app.pode_ver_veiculo(p_dono_id)
      when 'locacao' then exists (select 1 from public.locacoes l where l.id = p_dono_id and app.pode_ver_veiculo(l.veiculo_id))
      when 'cessao' then exists (select 1 from public.cessoes c where c.id = p_dono_id and app.pode_ver_veiculo(c.veiculo_id))
      when 'destinacao' then exists (select 1 from public.destinacoes d where d.id = p_dono_id and app.pode_ver_veiculo(d.veiculo_id))
      when 'baixa' then exists (select 1 from public.baixas b where b.id = p_dono_id and app.pode_ver_veiculo(b.veiculo_id))
      when 'abastecimento' then exists (select 1 from public.abastecimentos a where a.id = p_dono_id and app.pode_ver_veiculo(a.veiculo_id))
      when 'ordem_servico' then app.pode_ver_os(p_dono_id)
      when 'correcao' then app.tem_papel('gestor_geral', 'controle_interno')
        and exists (select 1 from public.correcoes_sim c where c.id = p_dono_id and c.entidade_id = app.entidade_atual())
      when 'fechamento' then app.tem_papel('gestor_geral', 'controle_interno')
        and exists (select 1 from public.fechamentos f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
    end, false);
  end if;
  if p_dono_tipo !~ '^[a-z_]+$' or to_regprocedure('app.anexo_ve_' || p_dono_tipo || '(uuid, text)') is null then
    return false;
  end if;
  execute format('select app.%I($1, $2)', 'anexo_ve_' || p_dono_tipo) into v_ok using p_dono_id, p_categoria;
  return coalesce(v_ok, false);
end
$$;

create or replace function app.pode_anexar(p_dono_tipo text, p_dono_id uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_ok boolean;
begin
  if p_dono_tipo in ('entidade', 'fornecedor', 'veiculo', 'locacao', 'cessao', 'destinacao', 'baixa', 'abastecimento',
                     'ordem_servico', 'correcao', 'fechamento') then
    return coalesce(case p_dono_tipo
      when 'entidade' then p_dono_id = app.entidade_atual() and app.tem_papel('administrador')
      when 'fornecedor' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
      when 'veiculo' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.veiculos v where v.id = p_dono_id and v.entidade_id = app.entidade_atual())
      when 'locacao' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.locacoes l where l.id = p_dono_id and l.entidade_id = app.entidade_atual())
      when 'cessao' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.cessoes c where c.id = p_dono_id and c.entidade_id = app.entidade_atual())
      when 'destinacao' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.destinacoes d where d.id = p_dono_id and d.entidade_id = app.entidade_atual())
      when 'baixa' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.baixas b where b.id = p_dono_id and b.entidade_id = app.entidade_atual())
      when 'abastecimento' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.abastecimentos a
                    where a.id = p_dono_id and a.entidade_id = app.entidade_atual() and a.cancelado_em is null)
      when 'ordem_servico' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.ordens_servico o
                    where o.id = p_dono_id and o.entidade_id = app.entidade_atual() and o.situacao <> 'cancelada')
      when 'correcao' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.correcoes_sim c
                    where c.id = p_dono_id and c.entidade_id = app.entidade_atual() and c.situacao <> 'retirada')
      when 'fechamento' then app.tem_papel('gestor_geral')
        and exists (select 1 from public.fechamentos f
                    where f.id = p_dono_id and f.entidade_id = app.entidade_atual() and f.situacao <> 'reaberto')
    end, false);
  end if;
  if p_dono_tipo !~ '^[a-z_]+$' or to_regprocedure('app.anexo_pode_' || p_dono_tipo || '(uuid)') is null then
    return false;
  end if;
  execute format('select app.%I($1)', 'anexo_pode_' || p_dono_tipo) into v_ok using p_dono_id;
  return coalesce(v_ok, false);
end
$$;

-- Donos da 8f: quem lê o pedido anexa, enquanto ele não está concluído.
create function app.anexo_ve_pedido(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$ select app.pode_ver_pedido(p_id) $$;
create function app.anexo_pode_pedido(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pedidos p where p.id = p_id and p.entidade_id = app.entidade_atual() and p.situacao <> 'concluido')
    and app.pode_ver_pedido(p_id)
$$;
revoke execute on function app.anexo_ve_pedido(uuid, text), app.anexo_pode_pedido(uuid) from public, anon, authenticated;
