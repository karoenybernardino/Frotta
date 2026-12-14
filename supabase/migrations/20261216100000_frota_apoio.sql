-- Etapa 3a: órgãos e unidades orçamentárias, fornecedores, contratos e regras de alerta.
-- Plano: docs/fases/etapa-3a-orgaos-fornecedores.md. Prova: supabase/tests/frota_apoio.test.sql.

-- ---------------------------------------------------------------------------
-- Estrutura orçamentária (tabelas 103 e 104 do SIM), por exercício
-- ---------------------------------------------------------------------------
create table public.orgaos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  exercicio integer not null check (exercicio between 2020 and 2100),
  codigo text not null check (codigo ~ '^[0-9]{2}$'),
  nome text not null check (length(trim(nome)) between 2 and 120),
  origem text not null default 'manual' check (origem in ('tce', 'manual')),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (entidade_id, exercicio, codigo),
  unique (id, entidade_id)
);

create table public.unidades_orcamentarias (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  orgao_id uuid not null,
  codigo text not null check (codigo ~ '^[0-9]{1,4}$'),
  nome text not null check (length(trim(nome)) between 2 and 120),
  tipo_adm text not null default 'D' check (tipo_adm in ('D', 'I')),
  unidade_id uuid, -- secretaria que dá a permissão
  origem text not null default 'manual' check (origem in ('tce', 'manual')),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (orgao_id, codigo),
  unique (id, entidade_id),
  foreign key (orgao_id, entidade_id) references public.orgaos (id, entidade_id),
  foreign key (unidade_id, entidade_id) references public.unidades (id, entidade_id)
);
create index uo_entidade_idx on public.unidades_orcamentarias (entidade_id);
create index uo_unidade_idx on public.unidades_orcamentarias (unidade_id);

-- ---------------------------------------------------------------------------
-- Fornecedores e contratos
-- ---------------------------------------------------------------------------
create table public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  tipo text not null check (tipo in ('posto', 'oficina', 'locadora')),
  tipo_doc text not null check (tipo_doc in ('1', '2')), -- SIM: 1 CNPJ, 2 CPF
  documento text not null,
  nome text not null check (length(trim(nome)) between 2 and 60),
  contato text not null default '' check (length(contato) <= 50),
  telefone text not null default '' check (length(telefone) <= 15),
  email text not null default '' check (length(email) <= 60),
  observacao text not null default '' check (length(observacao) <= 200),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (entidade_id, documento),
  unique (id, entidade_id),
  check (documento ~ case tipo_doc when '1' then '^[0-9]{14}$' else '^[0-9]{11}$' end)
);

create table public.contratos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  fornecedor_id uuid not null,
  numero text not null check (length(trim(numero)) between 1 and 15),
  inicio date not null,
  fim date not null,
  -- {"G": "6.120", ...}: preço contratado por item, texto decimal.
  precos jsonb not null default '{}' check (jsonb_typeof(precos) = 'object' and pg_column_size(precos) <= 1000),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (fornecedor_id, numero),
  unique (id, entidade_id),
  check (fim >= inicio),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id)
);
create index contratos_entidade_idx on public.contratos (entidade_id);

create table public.aditivos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  contrato_id uuid not null,
  numero text not null check (length(trim(numero)) between 1 and 15),
  fim_anterior date not null,
  fim_novo date not null,
  justificativa text not null check (length(trim(justificativa)) between 15 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (contrato_id, numero),
  check (fim_novo > fim_anterior),
  foreign key (contrato_id, entidade_id) references public.contratos (id, entidade_id)
);
create index aditivos_entidade_idx on public.aditivos (entidade_id);

-- Só o que difere do padrão (docs/requisitos.md).
create table public.regras_alerta (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null unique references public.entidades (id),
  limites jsonb not null default '{}' check (jsonb_typeof(limites) = 'object' and pg_column_size(limites) <= 2000),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

-- ---------------------------------------------------------------------------
-- Gatilhos de auditoria. Dado de pessoa (fornecedor pode ser CPF) não entra.
-- ---------------------------------------------------------------------------
create trigger auditar after insert or update on public.orgaos for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.unidades_orcamentarias for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.fornecedores for each row
  execute function app.auditar_sem('nome', 'documento', 'contato', 'telefone', 'email', 'observacao');
create trigger auditar after insert or update on public.contratos for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.aditivos for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.regras_alerta for each row execute function app.auditar_sem();

-- ---------------------------------------------------------------------------
-- Funções
-- ---------------------------------------------------------------------------

-- Importação do TCE-CE (ou de uma lista igual): inclui o que falta, atualiza o nome do que veio do TCE
-- e cria a secretaria de cada órgão. Nada é apagado. Devolve quantas unidades entraram.
create function public.importar_estrutura(p_exercicio int, p_orgaos jsonb) returns int
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_org jsonb;
  v_un jsonb;
  v_orgao uuid;
  v_secretaria uuid;
  v_nome text;
  v_novas int := 0;
  v_linhas int;
begin
  if v_entidade is null or not app.tem_papel('administrador') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  for v_org in select * from jsonb_array_elements(p_orgaos) loop
    v_nome := left(trim(v_org ->> 'nome'), 120);
    insert into public.orgaos (entidade_id, exercicio, codigo, nome, origem)
    values (v_entidade, p_exercicio, v_org ->> 'codigo', v_nome, 'tce')
    on conflict (entidade_id, exercicio, codigo) do nothing;
    update public.orgaos set nome = v_nome
    where entidade_id = v_entidade and exercicio = p_exercicio and codigo = v_org ->> 'codigo'
      and origem = 'tce' and nome <> v_nome;
    select id into v_orgao from public.orgaos
    where entidade_id = v_entidade and exercicio = p_exercicio and codigo = v_org ->> 'codigo';

    insert into public.unidades (entidade_id, nome) values (v_entidade, v_nome)
    on conflict (entidade_id, nome) do nothing;
    select id into v_secretaria from public.unidades where entidade_id = v_entidade and nome = v_nome;

    for v_un in select * from jsonb_array_elements(v_org -> 'unidades') loop
      insert into public.unidades_orcamentarias (entidade_id, orgao_id, codigo, nome, tipo_adm, unidade_id, origem)
      values (v_entidade, v_orgao, v_un ->> 'codigo', left(trim(v_un ->> 'nome'), 120),
              coalesce(v_un ->> 'tipo_adm', 'D'), v_secretaria, 'tce')
      on conflict (orgao_id, codigo) do nothing;
      get diagnostics v_linhas = row_count;
      v_novas := v_novas + v_linhas;
    end loop;
  end loop;
  return v_novas;
end
$$;

-- A vigência só muda por aditivo, com número e justificativa.
create function public.registrar_aditivo(p_contrato uuid, p_numero text, p_fim date, p_justificativa text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_fim date;
begin
  select fim into v_fim from public.contratos where id = p_contrato and entidade_id = v_entidade for update;
  if not app.tem_papel('gestor_geral') or v_fim is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  insert into public.aditivos (entidade_id, contrato_id, numero, fim_anterior, fim_novo, justificativa)
  values (v_entidade, p_contrato, p_numero, v_fim, p_fim, p_justificativa);
  update public.contratos set fim = p_fim where id = p_contrato;
end
$$;

revoke execute on function public.importar_estrutura(int, jsonb),
  public.registrar_aditivo(uuid, text, date, text) from public, anon;
grant execute on function public.importar_estrutura(int, jsonb),
  public.registrar_aditivo(uuid, text, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Anexos e documentos: o gestor geral também envia; dono novo "fornecedor".
-- ---------------------------------------------------------------------------
create or replace function app.pode_ver_anexo(p_dono_tipo text, p_dono_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual()
      and (p_categoria in ('brasao', 'cabecalho', 'rodape') or app.tem_papel('administrador', 'controle_interno'))
    when 'fornecedor' then app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')
      and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
  end, false)
$$;

create or replace function app.pode_anexar(p_dono_tipo text, p_dono_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual() and app.tem_papel('administrador')
    when 'fornecedor' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
  end, false)
$$;

create or replace function app.pode_enviar_arquivo() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.tem_papel('administrador', 'gestor_geral')
$$;

-- ---------------------------------------------------------------------------
-- RLS e GRANTs. Sem DELETE.
-- ---------------------------------------------------------------------------
alter table public.orgaos enable row level security;
alter table public.unidades_orcamentarias enable row level security;
alter table public.fornecedores enable row level security;
alter table public.contratos enable row level security;
alter table public.aditivos enable row level security;
alter table public.regras_alerta enable row level security;

grant select, insert (entidade_id, exercicio, codigo, nome, origem), update (nome) on public.orgaos to authenticated;
create policy orgaos_le on public.orgaos for select to authenticated
  using (entidade_id = (select app.entidade_atual()));
create policy orgaos_inclui on public.orgaos for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));
create policy orgaos_altera on public.orgaos for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));

grant select, insert (entidade_id, orgao_id, codigo, nome, tipo_adm, unidade_id, origem),
  update (nome, tipo_adm, unidade_id) on public.unidades_orcamentarias to authenticated;
create policy uo_le on public.unidades_orcamentarias for select to authenticated
  using (entidade_id = (select app.entidade_atual()));
create policy uo_inclui on public.unidades_orcamentarias for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));
create policy uo_altera on public.unidades_orcamentarias for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));

grant select,
  insert (entidade_id, tipo, tipo_doc, documento, nome, contato, telefone, email, observacao),
  update (tipo, tipo_doc, documento, nome, contato, telefone, email, observacao, ativo)
  on public.fornecedores to authenticated;
create policy fornecedores_le on public.fornecedores for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')));
create policy fornecedores_inclui on public.fornecedores for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));
create policy fornecedores_altera on public.fornecedores for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));

-- "fim" não tem UPDATE: só por registrar_aditivo.
grant select, insert (entidade_id, fornecedor_id, numero, inicio, fim, precos), update (numero, inicio, precos)
  on public.contratos to authenticated;
create policy contratos_frota_le on public.contratos for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')));
create policy contratos_frota_inclui on public.contratos for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));
create policy contratos_frota_altera on public.contratos for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));

grant select on public.aditivos to authenticated;
create policy aditivos_le on public.aditivos for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')));

grant select, insert (entidade_id, limites), update (entidade_id, limites) on public.regras_alerta to authenticated;
create policy regras_le on public.regras_alerta for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')));
create policy regras_inclui on public.regras_alerta for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador', 'gestor_geral')));
create policy regras_altera on public.regras_alerta for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador', 'gestor_geral')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador', 'gestor_geral')));

-- O gestor geral lê a trilha do que é da frota, para o histórico das fichas.
create policy auditoria_frota on public.auditoria for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos']));
