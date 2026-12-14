-- Etapa 2d: área da equipe FROTTA e autorização de suporte. Plano: docs/fases/etapa-2d-equipe.md.
-- Prova: supabase/tests/equipe.test.sql.

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
-- Contrato e contato do cliente com a FROTTA (um por entidade; o histórico é a auditoria).
create table public.entidade_contratos (
  entidade_id uuid primary key references public.entidades (id),
  numero text not null check (length(trim(numero)) between 1 and 40),
  processo text not null check (length(trim(processo)) between 3 and 80),
  inicio date not null,
  fim date not null,
  valor_mensal numeric(12, 2) not null check (valor_mensal > 0),
  gestor text not null check (length(trim(gestor)) between 3 and 200),
  fiscal text not null check (length(trim(fiscal)) between 3 and 200),
  endereco text not null check (length(trim(endereco)) between 3 and 300),
  telefone text not null check (length(trim(telefone)) between 8 and 20),
  habitantes integer check (habitantes > 0),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check (fim > inicio)
);

-- Autorização de suporte: o cliente libera a leitura, com prazo de até um dia.
create table public.autorizacoes_suporte (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  motivo text not null check (length(trim(motivo)) between 3 and 300),
  expira_em timestamptz not null,
  encerrada_em timestamptz,
  autorizado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  check (expira_em <= criado_em + interval '1 day')
);
create index autorizacoes_entidade_idx on public.autorizacoes_suporte (entidade_id, expira_em desc);
create index auditoria_usuario_idx on public.auditoria (usuario_id, criado_em desc);

-- ---------------------------------------------------------------------------
-- Funções de apoio
-- ---------------------------------------------------------------------------
-- Quem vê dado de cliente é marcado pessoa a pessoa; o administrador da equipe sempre vê.
alter table public.equipe add column ve_clientes boolean not null default false;

create function app.ve_clientes() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.eh_equipe() and exists (
    select 1 from public.equipe e
    where e.usuario_id = auth.uid() and (e.papel = 'administrador' or e.ve_clientes))
$$;

create function app.suporte_liberado(p_entidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.ve_clientes()
    and exists (
      select 1 from public.autorizacoes_suporte a
      where a.entidade_id = p_entidade and a.encerrada_em is null and a.expira_em > now()
    )
$$;

create function app.tem_cadastro(p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.usuarios u where u.id = p_usuario)
$$;

create function app.exigir_equipe(variadic p_papeis public.papel_equipe[] default '{}') returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.eh_equipe(variadic p_papeis) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
end
$$;

create function app.gerar_codigo_equipe() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_codigo text;
begin
  for i in 1..50 loop
    v_codigo := 'FRT-' || lpad(floor(random() * 10000)::int::text, 4, '0');
    if not exists (select 1 from public.equipe where codigo_acesso = v_codigo) then
      return v_codigo;
    end if;
  end loop;
  raise exception 'sem código de acesso livre';
end
$$;

-- Pela API, o código é sempre o do banco.
create function app.atribui_codigo_equipe() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    new.codigo_acesso := app.gerar_codigo_equipe();
  end if;
  return new;
end
$$;
create trigger equipe_atribui_codigo before insert on public.equipe
  for each row execute function app.atribui_codigo_equipe();

create function app.protege_propria_equipe() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.usuario_id = auth.uid() and (new.ativo, new.papel, new.ve_clientes) is distinct from (old.ativo, old.papel, old.ve_clientes) then
    raise exception 'não é permitido alterar o próprio acesso' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger equipe_protege_propria before update on public.equipe
  for each row execute function app.protege_propria_equipe();

-- Nome de pessoa e telefone não entram na auditoria (agora também no contrato).
create or replace function app.auditar_alteracao() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_pessoais text[] := case
    when tg_table_name in ('usuarios', 'equipe') then array['nome', 'cpf']
    when tg_table_name = 'entidade_contratos' then array['gestor', 'fiscal', 'telefone']
    else array[]::text[] end;
  v_antes jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) - v_pessoais end;
  v_depois jsonb := to_jsonb(new) - v_pessoais;
begin
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_tabela, alvo_id, antes, depois)
  values (
    case when tg_table_name = 'entidades' then (v_depois ->> 'id')::uuid
         else (v_depois ->> 'entidade_id')::uuid end,
    auth.uid(),
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    coalesce(v_depois ->> 'id', v_depois ->> 'usuario_id', v_depois ->> 'modulo'),
    v_antes,
    v_depois
  );
  return null;
end
$$;
create trigger auditar after insert or update on public.entidade_contratos
  for each row execute function app.auditar_alteracao();
create trigger auditar after insert or update on public.autorizacoes_suporte
  for each row execute function app.auditar_alteracao();

-- ---------------------------------------------------------------------------
-- Autorização de suporte (só o administrador do cliente)
-- ---------------------------------------------------------------------------
create function public.autorizar_suporte(p_motivo text, p_horas int) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not app.tem_papel('administrador') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_horas is null or p_horas not in (1, 4, 24) then
    raise exception 'prazo inválido' using errcode = '22023';
  end if;
  insert into public.autorizacoes_suporte (entidade_id, motivo, expira_em)
  values (v_entidade, p_motivo, now() + make_interval(hours => p_horas));
end
$$;

create function public.encerrar_suporte(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not app.tem_papel('administrador') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.autorizacoes_suporte set encerrada_em = now()
  where id = p_id and entidade_id = v_entidade and encerrada_em is null;
  if not found then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
end
$$;

-- A equipe registra cada abertura dos dados liberados.
create function public.registrar_acesso_suporte(p_entidade uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not app.suporte_liberado(p_entidade) then
    raise exception 'sem autorização de suporte' using errcode = '42501';
  end if;
  insert into public.auditoria (entidade_id, usuario_id, acao) values (p_entidade, auth.uid(), 'suporte.consulta');
end
$$;

-- ---------------------------------------------------------------------------
-- Clientes (equipe)
-- ---------------------------------------------------------------------------
-- Só quando a entidade não tem administrador ativo. Devolve o código de acesso.
create function public.criar_admin_cliente(p_entidade uuid, p_id uuid, p_nome text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_codigo text;
begin
  perform app.exigir_equipe('administrador', 'implantacao');
  perform 1 from public.entidades where id = p_entidade for update;
  if not found or app.e_da_equipe(p_id) or exists (
    select 1 from public.vinculos v join public.usuarios u on u.id = v.usuario_id
    where v.entidade_id = p_entidade and v.papel = 'administrador' and v.ativo and u.ativo
  ) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  v_codigo := app.gerar_codigo(p_entidade);
  insert into public.usuarios (id, entidade_id, codigo_acesso, nome) values (p_id, p_entidade, v_codigo, p_nome);
  insert into public.vinculos (entidade_id, usuario_id, papel) values (p_entidade, p_id, 'administrador');
  return v_codigo;
end
$$;

-- Entidade, contrato, módulos e primeiro administrador numa transação só.
create function public.criar_cliente(p_admin uuid, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid; v_codigo text;
begin
  perform app.exigir_equipe('administrador', 'implantacao');
  insert into public.municipios (codigo, nome) values (p ->> 'municipio_codigo', p ->> 'municipio_nome')
  on conflict (codigo) do nothing;
  insert into public.entidades (municipio_codigo, tipo, nome, cnpj, sigla)
  values (p ->> 'municipio_codigo', (p ->> 'tipo')::public.tipo_entidade, p ->> 'nome', p ->> 'cnpj', p ->> 'sigla')
  returning id into v_id;
  insert into public.entidade_contratos
    (entidade_id, numero, processo, inicio, fim, valor_mensal, gestor, fiscal, endereco, telefone, habitantes)
  values (v_id, p ->> 'numero', p ->> 'processo', (p ->> 'inicio')::date, (p ->> 'fim')::date,
    (p ->> 'valor_mensal')::numeric, p ->> 'gestor', p ->> 'fiscal', p ->> 'endereco', p ->> 'telefone',
    (p ->> 'habitantes')::int);
  insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo)
  select v_id, m::public.modulo, true, 'Contrato ' || (p ->> 'numero')
  from jsonb_array_elements_text(p -> 'modulos') m;
  v_codigo := public.criar_admin_cliente(v_id, p_admin, p ->> 'admin_nome');
  return jsonb_build_object('entidade', v_id, 'codigo', v_codigo);
end
$$;

-- Liga e desliga; só grava o que mudou. O RLS confere o papel.
create function public.definir_modulos(p_entidade uuid, p_modulos public.modulo[], p_motivo text) returns void
language plpgsql volatile security invoker set search_path = '' as $$
begin
  perform app.exigir_equipe('administrador', 'implantacao');
  insert into public.entidade_modulos (entidade_id, modulo, ativo, motivo)
  select p_entidade, m, m = any (p_modulos), p_motivo
  from unnest(enum_range(null::public.modulo)) m
  where (m = any (p_modulos)) is distinct from coalesce(
    (select e.ativo from public.entidade_modulos e where e.entidade_id = p_entidade and e.modulo = m), false)
  on conflict (entidade_id, modulo) do update set ativo = excluded.ativo, motivo = excluded.motivo;
end
$$;

-- Situação só por aqui, sempre com motivo.
revoke update (situacao) on public.entidades from authenticated;
create function public.mudar_situacao_entidade(p_entidade uuid, p_situacao public.situacao_entidade, p_motivo text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_atual public.situacao_entidade;
begin
  select situacao into v_atual from public.entidades where id = p_entidade for update;
  -- Suspender e reativar: só administrador. Ativar a implantação: também quem implanta.
  if v_atual = 'implantacao' and p_situacao = 'ativa' then
    perform app.exigir_equipe('administrador', 'implantacao');
  else
    perform app.exigir_equipe('administrador');
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'falta o motivo' using errcode = '22023';
  end if;
  update public.entidades set situacao = p_situacao where id = p_entidade;
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_tabela, alvo_id, depois)
  values (p_entidade, auth.uid(), 'entidade.situacao', 'entidades', p_entidade::text,
    jsonb_build_object('situacao', p_situacao, 'motivo', left(p_motivo, 500)));
end
$$;

-- Os administradores são o contato da equipe para dar e devolver o acesso.
create function public.administradores_do_cliente(p_entidade uuid)
returns table (id uuid, nome text, codigo_acesso text, ativo boolean, com_fator boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.ve_clientes() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return query
    select u.id, u.nome, u.codigo_acesso, u.ativo,
      exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified')
    from public.usuarios u
    where u.entidade_id = p_entidade and exists (
      select 1 from public.vinculos v where v.usuario_id = u.id and v.ativo and v.papel = 'administrador')
    order by u.nome;
end
$$;

-- Só contagem, sem dado pessoal.
create function public.usuarios_por_cliente() returns table (entidade_id uuid, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.exigir_equipe();
  return query select u.entidade_id, count(*) from public.usuarios u where u.ativo group by u.entidade_id;
end
$$;

-- Antes de gravar a senha provisória de um administrador de cliente.
create function public.redefinir_admin_cliente(p_usuario uuid, p_motivo text, p_zerar_fator boolean default false) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid;
begin
  if p_zerar_fator then
    perform app.exigir_equipe('administrador');
  else
    perform app.exigir_equipe('administrador', 'implantacao');
  end if;
  if not app.ve_clientes() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select u.entidade_id into v_entidade from public.usuarios u
  where u.id = p_usuario and u.ativo and exists (
    select 1 from public.vinculos v where v.usuario_id = u.id and v.ativo and v.papel = 'administrador');
  if v_entidade is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  -- O cliente lê o motivo na trilha dele.
  if length(btrim(coalesce(p_motivo, ''))) not between 3 and 300 then
    raise exception 'motivo obrigatório' using errcode = '22023';
  end if;
  update public.usuarios set troca_senha_obrigatoria = true where id = p_usuario;
  delete from auth.sessions where user_id = p_usuario;
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_tabela, alvo_id, depois)
  values (v_entidade, auth.uid(), 'acesso.redefinido', 'usuarios', p_usuario::text,
    jsonb_build_object('motivo', btrim(p_motivo), 'segundo_fator_apagado', p_zerar_fator));
end
$$;

-- ---------------------------------------------------------------------------
-- Equipe
-- ---------------------------------------------------------------------------
create function public.redefinir_acesso_equipe(p_usuario uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.exigir_equipe('administrador');
  if p_usuario = auth.uid() or not app.e_da_equipe(p_usuario) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.equipe set troca_senha_obrigatoria = true where usuario_id = p_usuario;
  delete from auth.sessions where user_id = p_usuario;
  insert into public.auditoria (usuario_id, acao, alvo_tabela, alvo_id)
  values (auth.uid(), 'acesso.redefinido', 'equipe', p_usuario::text);
end
$$;

-- Segundo fator e último acesso de cada pessoa, numa consulta só.
create function public.situacao_equipe()
returns table (usuario_id uuid, com_fator boolean, ultimo_acesso timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.exigir_equipe();
  return query
    select e.usuario_id,
      exists (select 1 from auth.mfa_factors f where f.user_id = e.usuario_id and f.status = 'verified'),
      (select max(a.criado_em) from public.auditoria a
        where a.usuario_id = e.usuario_id and a.acao = 'sessao.entrada')
    from public.equipe e;
end
$$;

-- Primeiro administrador da equipe: só o servidor, e só enquanto não há nenhum.
create function public.criar_primeiro_admin_equipe(p_id uuid, p_nome text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_codigo text;
begin
  lock table public.equipe in exclusive mode;
  if exists (select 1 from public.equipe e where e.papel = 'administrador' and e.ativo) or app.tem_cadastro(p_id) then
    raise exception 'já existe administrador na equipe' using errcode = '42501';
  end if;
  v_codigo := app.gerar_codigo_equipe();
  insert into public.equipe (usuario_id, codigo_acesso, nome, papel) values (p_id, v_codigo, p_nome, 'administrador');
  return v_codigo;
end
$$;

-- ---------------------------------------------------------------------------
-- RLS e GRANTs
-- ---------------------------------------------------------------------------
grant execute on function app.ve_clientes(), app.suporte_liberado(uuid), app.tem_cadastro(uuid),
  app.exigir_equipe(public.papel_equipe[]), app.gerar_codigo_equipe() to authenticated;

revoke execute on function public.autorizar_suporte(text, int), public.encerrar_suporte(uuid),
  public.registrar_acesso_suporte(uuid), public.criar_admin_cliente(uuid, uuid, text),
  public.criar_cliente(uuid, jsonb), public.definir_modulos(uuid, public.modulo[], text),
  public.mudar_situacao_entidade(uuid, public.situacao_entidade, text), public.administradores_do_cliente(uuid),
  public.usuarios_por_cliente(), public.redefinir_admin_cliente(uuid, text, boolean),
  public.redefinir_acesso_equipe(uuid), public.situacao_equipe(), public.criar_primeiro_admin_equipe(uuid, text)
  from public, anon, authenticated;
grant execute on function public.autorizar_suporte(text, int), public.encerrar_suporte(uuid),
  public.registrar_acesso_suporte(uuid), public.criar_admin_cliente(uuid, uuid, text),
  public.criar_cliente(uuid, jsonb), public.definir_modulos(uuid, public.modulo[], text),
  public.mudar_situacao_entidade(uuid, public.situacao_entidade, text), public.administradores_do_cliente(uuid),
  public.usuarios_por_cliente(), public.redefinir_admin_cliente(uuid, text, boolean),
  public.redefinir_acesso_equipe(uuid), public.situacao_equipe() to authenticated;
grant execute on function public.criar_primeiro_admin_equipe(uuid, text) to service_role;

alter table public.entidade_contratos enable row level security;
alter table public.autorizacoes_suporte enable row level security;

grant select on public.entidade_contratos to authenticated;
grant insert (entidade_id, numero, processo, inicio, fim, valor_mensal, gestor, fiscal, endereco, telefone, habitantes),
  update (numero, processo, inicio, fim, valor_mensal, gestor, fiscal, endereco, telefone, habitantes)
  on public.entidade_contratos to authenticated;
grant select, insert, update on public.entidade_contratos, public.autorizacoes_suporte to service_role;
create policy contratos_le on public.entidade_contratos for select to authenticated
  using ((entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador', 'controle_interno')))
         or (select app.eh_equipe()));
create policy contratos_inclui on public.entidade_contratos for insert to authenticated
  with check ((select app.eh_equipe('administrador', 'implantacao')));
create policy contratos_altera on public.entidade_contratos for update to authenticated
  using ((select app.eh_equipe('administrador', 'implantacao')))
  with check ((select app.eh_equipe('administrador', 'implantacao')));

-- Escrita só pelas funções acima.
grant select on public.autorizacoes_suporte to authenticated;
create policy autorizacoes_le on public.autorizacoes_suporte for select to authenticated
  using ((entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador', 'controle_interno')))
         or (select app.eh_equipe()));

-- equipe: só o administrador da equipe inclui e altera.
grant insert (usuario_id, codigo_acesso, nome, papel, ve_clientes), update (papel, ativo, ve_clientes)
  on public.equipe to authenticated;
create policy equipe_inclui on public.equipe for insert to authenticated
  with check ((select app.eh_equipe('administrador')) and usuario_id <> (select auth.uid())
              and troca_senha_obrigatoria and not app.tem_cadastro(usuario_id));
create policy equipe_altera on public.equipe for update to authenticated
  using ((select app.eh_equipe('administrador')))
  with check ((select app.eh_equipe('administrador')));

-- Com autorização válida, a equipe lê (nunca escreve) o dado do cliente.
create policy unidades_suporte on public.unidades for select to authenticated
  using (app.suporte_liberado(entidade_id));
create policy usuarios_suporte on public.usuarios for select to authenticated
  using (app.suporte_liberado(entidade_id));
create policy vinculos_suporte on public.vinculos for select to authenticated
  using (app.suporte_liberado(entidade_id));
create policy auditoria_suporte on public.auditoria for select to authenticated
  using (app.suporte_liberado(entidade_id));

-- Registros da equipe (E09): o que a própria equipe fez.
create policy auditoria_equipe on public.auditoria for select to authenticated
  using ((select app.eh_equipe()) and app.e_da_equipe(usuario_id));
