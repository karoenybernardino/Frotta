-- Etapa 2a: entidades, unidades, usuários, vínculos, equipe, módulos e auditoria.
-- Plano: docs/fases/etapa-2a-banco-acesso.md. Portado do LicCONT (20261108140000).
-- Prova: supabase/tests/acesso_isolamento.test.sql.
-- O vínculo vem das TABELAS, não do token: desativar o usuário ou encerrar a
-- sessão corta o acesso na hora. Nada é apagado, só desativado.

create type public.tipo_entidade as enum ('P', 'C');
create type public.situacao_entidade as enum ('implantacao', 'ativa', 'suspensa');
create type public.modo_entrega as enum ('contabilidade', 'remessa');
create type public.modulo as enum ('combustivel', 'manutencao', 'multas_sinistros', 'escolar_pacientes');
create type public.papel as enum
  ('administrador', 'gestor_geral', 'responsavel_transporte', 'fiscal_contrato', 'controle_interno');
create type public.papel_equipe as enum ('administrador', 'implantacao', 'suporte', 'financeiro');

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table public.municipios (
  codigo text primary key check (codigo ~ '^[0-9]{3}$'), -- código do TCE-CE
  nome text not null check (length(trim(nome)) between 2 and 100)
);

create table public.entidades (
  id uuid primary key default gen_random_uuid(),
  municipio_codigo text not null references public.municipios (codigo),
  tipo public.tipo_entidade not null,
  nome text not null check (length(trim(nome)) between 3 and 200),
  cnpj text not null unique check (cnpj ~ '^[0-9]{14}$'),
  sigla text not null check (sigla ~ '^[A-Z]{3}$' and sigla <> 'FRT'), -- FRT é da equipe
  situacao public.situacao_entidade not null default 'implantacao',
  modo_entrega public.modo_entrega not null default 'contabilidade',
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (municipio_codigo, tipo)
);

create table public.unidades (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  nome text not null check (length(trim(nome)) between 2 and 120),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (entidade_id, nome),
  unique (id, entidade_id) -- alvo de chave composta
);

-- O e-mail de login (interno) fica só em auth.users.
create table public.usuarios (
  id uuid primary key references auth.users (id),
  entidade_id uuid not null references public.entidades (id),
  codigo_acesso text not null unique check (codigo_acesso ~ '^[A-Z]{3}-[0-9]{4}$'),
  nome text not null check (length(trim(nome)) between 2 and 200),
  cpf text check (cpf ~ '^[0-9]{11}$'),
  ativo boolean not null default true,
  troca_senha_obrigatoria boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id)
);
create index usuarios_entidade_idx on public.usuarios (entidade_id);

-- Chaves compostas: usuário e unidade são sempre da entidade do vínculo.
create table public.vinculos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  usuario_id uuid not null,
  unidade_id uuid, -- vazio = todas as unidades
  papel public.papel not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique nulls not distinct (usuario_id, unidade_id, papel),
  check (unidade_id is not null or papel in ('administrador', 'gestor_geral', 'controle_interno')),
  foreign key (usuario_id, entidade_id) references public.usuarios (id, entidade_id),
  foreign key (unidade_id, entidade_id) references public.unidades (id, entidade_id)
);
create index vinculos_entidade_idx on public.vinculos (entidade_id);
create index vinculos_unidade_idx on public.vinculos (unidade_id);

create table public.equipe (
  usuario_id uuid primary key references auth.users (id),
  codigo_acesso text not null unique check (codigo_acesso ~ '^FRT-[0-9]{4}$'),
  nome text not null check (length(trim(nome)) between 2 and 200),
  papel public.papel_equipe not null,
  ativo boolean not null default true,
  troca_senha_obrigatoria boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

create table public.entidade_modulos (
  entidade_id uuid not null references public.entidades (id),
  modulo public.modulo not null,
  ativo boolean not null,
  motivo text not null check (length(trim(motivo)) between 3 and 500),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  primary key (entidade_id, modulo)
);

-- Só inclusão. Sem chave estrangeira para usuário: o rastro não depende da conta.
create table public.auditoria (
  id bigint generated always as identity primary key,
  entidade_id uuid references public.entidades (id),
  usuario_id uuid,
  acao text not null check (acao ~ '^[a-z_]+(\.[a-z_]+)*$'),
  alvo_tabela text check (length(alvo_tabela) <= 63),
  alvo_id text check (length(alvo_id) <= 64),
  antes jsonb check (pg_column_size(antes) <= 8192),
  depois jsonb check (pg_column_size(depois) <= 8192),
  ip inet,
  aparelho text check (length(aparelho) <= 300),
  criado_em timestamptz not null default now()
);
create index auditoria_entidade_idx on public.auditoria (entidade_id, criado_em desc);

-- ---------------------------------------------------------------------------
-- Funções de vínculo (esquema app, fora da Data API)
-- ---------------------------------------------------------------------------

-- A sessão do token ainda existe? Encerrar sessões apaga a linha em auth.sessions.
create function app.sessao_valida() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions s
    where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid and s.user_id = auth.uid()
  )
$$;

-- Entidade do usuário logado; nulo corta todo o acesso. Papéis que veem tudo
-- exigem o segundo fator (aal2).
create function app.entidade_atual() returns uuid
language sql stable security definer set search_path = '' as $$
  select u.entidade_id
  from public.usuarios u
  join public.entidades e on e.id = u.entidade_id
  where u.id = auth.uid()
    and u.ativo
    and not u.troca_senha_obrigatoria
    and e.situacao <> 'suspensa'
    and app.sessao_valida()
    and (
      coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (
        select 1 from public.vinculos v
        where v.usuario_id = u.id and v.ativo
          and v.papel in ('administrador', 'gestor_geral', 'controle_interno')
      )
    )
$$;

create function app.tem_papel(variadic p_papeis public.papel[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vinculos v
    where v.usuario_id = auth.uid() and v.ativo and v.papel = any (p_papeis)
      and v.entidade_id = app.entidade_atual()
  )
$$;

create function app.unidades_permitidas() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select u.id from public.unidades u
  where u.entidade_id = app.entidade_atual()
    and (
      (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno'))
      or exists (
        select 1 from public.vinculos v
        where v.unidade_id = u.id and v.usuario_id = auth.uid() and v.ativo
      )
    )
$$;

-- Usar no WITH CHECK de toda tabela de lançamento de módulo opcional.
create function app.modulo_ativo(p_modulo public.modulo) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.entidade_modulos m
    where m.entidade_id = app.entidade_atual() and m.modulo = p_modulo and m.ativo
  )
$$;

-- Sem papéis informados, vale qualquer pessoa da equipe.
create function app.eh_equipe(variadic p_papeis public.papel_equipe[] default '{}') returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and app.sessao_valida()
    and exists (
      select 1 from public.equipe e
      where e.usuario_id = auth.uid() and e.ativo and not e.troca_senha_obrigatoria
        and (cardinality(p_papeis) = 0 or e.papel = any (p_papeis))
    )
$$;

create function app.e_da_equipe(p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipe e where e.usuario_id = p_usuario)
$$;

grant execute on function app.sessao_valida(), app.entidade_atual(), app.tem_papel(public.papel[]),
  app.unidades_permitidas(), app.modulo_ativo(public.modulo), app.eh_equipe(public.papel_equipe[]),
  app.e_da_equipe(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------------

-- Auditoria imutável: nem o dono da tabela altera ou apaga.
create function app.auditoria_imutavel() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'auditoria é só inclusão';
end
$$;
create trigger auditoria_sem_update_delete before update or delete on public.auditoria
  for each row execute function app.auditoria_imutavel();
create trigger auditoria_sem_truncate before truncate on public.auditoria
  for each statement execute function app.auditoria_imutavel();

-- Ninguém altera o próprio acesso (nem se promove, nem se bloqueia).
create function app.protege_proprio_usuario() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.id = auth.uid() and new.ativo is distinct from old.ativo then
    raise exception 'não é permitido alterar o próprio acesso' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger usuarios_protege_proprio before update on public.usuarios
  for each row execute function app.protege_proprio_usuario();

create function app.protege_proprio_vinculo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.usuario_id = auth.uid() then
    raise exception 'não é permitido alterar o próprio acesso' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger vinculos_protege_proprio before insert or update on public.vinculos
  for each row execute function app.protege_proprio_vinculo();

-- Auditoria automática: não depende do app. Nome e CPF de pessoa não entram.
create function app.auditar_alteracao() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_pessoais text[] := case when tg_table_name in ('usuarios', 'equipe')
                            then array['nome', 'cpf'] else array[]::text[] end;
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
create trigger auditar after insert or update on public.entidades
  for each row execute function app.auditar_alteracao();
create trigger auditar after insert or update on public.unidades
  for each row execute function app.auditar_alteracao();
create trigger auditar after insert or update on public.usuarios
  for each row execute function app.auditar_alteracao();
create trigger auditar after insert or update on public.vinculos
  for each row execute function app.auditar_alteracao();
create trigger auditar after insert or update on public.equipe
  for each row execute function app.auditar_alteracao();
create trigger auditar after insert or update on public.entidade_modulos
  for each row execute function app.auditar_alteracao();

-- ---------------------------------------------------------------------------
-- RLS e GRANTs (nada automático: ver a migration da convenção). Sem DELETE.
-- ---------------------------------------------------------------------------
alter table public.municipios enable row level security;
alter table public.entidades enable row level security;
alter table public.unidades enable row level security;
alter table public.usuarios enable row level security;
alter table public.vinculos enable row level security;
alter table public.equipe enable row level security;
alter table public.entidade_modulos enable row level security;
alter table public.auditoria enable row level security;

-- municipios: dado público.
grant select, insert on public.municipios to authenticated;
create policy municipios_le on public.municipios for select to authenticated using (true);
create policy municipios_inclui on public.municipios for insert to authenticated
  with check ((select app.eh_equipe('administrador', 'implantacao')));

grant select on public.entidades to authenticated;
grant insert (municipio_codigo, tipo, nome, cnpj, sigla, situacao, modo_entrega),
  update (nome, cnpj, situacao, modo_entrega) on public.entidades to authenticated;
create policy entidades_le on public.entidades for select to authenticated
  using (id = (select app.entidade_atual()) or (select app.eh_equipe()));
create policy entidades_inclui on public.entidades for insert to authenticated
  with check ((select app.eh_equipe('administrador', 'implantacao')));
create policy entidades_altera on public.entidades for update to authenticated
  using ((select app.eh_equipe('administrador', 'implantacao')))
  with check ((select app.eh_equipe('administrador', 'implantacao')));

-- unidades: o nome é visível à entidade toda; o dado da unidade é que é filtrado.
grant select on public.unidades to authenticated;
grant insert (entidade_id, nome), update (nome, ativa) on public.unidades to authenticated;
create policy unidades_le on public.unidades for select to authenticated
  using (entidade_id = (select app.entidade_atual()));
create policy unidades_inclui on public.unidades for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));
create policy unidades_altera on public.unidades for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));

-- usuarios: cpf sem SELECT; codigo_acesso, entidade e troca de senha sem UPDATE.
grant select (id, entidade_id, codigo_acesso, nome, ativo, troca_senha_obrigatoria, criado_em, criado_por),
  insert (id, entidade_id, codigo_acesso, nome, cpf),
  update (nome, cpf, ativo) on public.usuarios to authenticated;
create policy usuarios_le on public.usuarios for select to authenticated
  using (
    (id = (select auth.uid()) and ativo and (select app.sessao_valida()))
    or (entidade_id = (select app.entidade_atual())
        and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')))
  );
create policy usuarios_inclui on public.usuarios for insert to authenticated
  with check (
    entidade_id = (select app.entidade_atual())
    and (select app.tem_papel('administrador'))
    and id <> (select auth.uid())
    and troca_senha_obrigatoria
    and not app.e_da_equipe(id)
  );
create policy usuarios_altera on public.usuarios for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));

grant select on public.vinculos to authenticated;
grant insert (entidade_id, usuario_id, unidade_id, papel), update (ativo) on public.vinculos to authenticated;
create policy vinculos_le on public.vinculos for select to authenticated
  using (
    (usuario_id = (select auth.uid()) and (select app.sessao_valida()))
    or (entidade_id = (select app.entidade_atual())
        and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')))
  );
create policy vinculos_inclui on public.vinculos for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));
create policy vinculos_altera on public.vinculos for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));

-- equipe: a própria linha (para o login saber quem é) ou a equipe. Escrita na 2d.
grant select on public.equipe to authenticated;
create policy equipe_le on public.equipe for select to authenticated
  using ((usuario_id = (select auth.uid()) and (select app.sessao_valida())) or (select app.eh_equipe()));

grant select on public.entidade_modulos to authenticated;
grant insert (entidade_id, modulo, ativo, motivo), update (ativo, motivo)
  on public.entidade_modulos to authenticated;
create policy modulos_le on public.entidade_modulos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) or (select app.eh_equipe()));
create policy modulos_inclui on public.entidade_modulos for insert to authenticated
  with check ((select app.eh_equipe('administrador', 'implantacao')));
create policy modulos_altera on public.entidade_modulos for update to authenticated
  using ((select app.eh_equipe('administrador', 'implantacao')))
  with check ((select app.eh_equipe('administrador', 'implantacao')));

-- auditoria: inclusão só pelos gatilhos.
grant select on public.auditoria to authenticated;
create policy auditoria_le on public.auditoria for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('administrador', 'controle_interno')));
