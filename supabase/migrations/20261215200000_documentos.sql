-- Etapa 2e: dados da entidade, timbrado, anexos e documentos. Plano: docs/fases/etapa-2e-documentos.md.
-- Prova: supabase/tests/documentos.test.sql.

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

-- Quem responde pelo envio ao SIM (T95). Tem dado pessoal: não é lido pela entidade toda.
create table public.entidade_dados (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null unique references public.entidades (id),
  codigo_sim text not null check (codigo_sim ~ '^[0-9]{4}$'),
  responsavel_nome text not null check (length(trim(responsavel_nome)) between 2 and 60),
  responsavel_cargo text not null check (length(trim(responsavel_cargo)) between 2 and 40),
  responsavel_cpf text not null check (responsavel_cpf ~ '^[0-9]{11}$'),
  responsavel_email text not null check (length(responsavel_email) between 3 and 120),
  responsavel_telefone text not null check (responsavel_telefone ~ '^[0-9]{10,11}$'),
  portaria_numero text not null check (length(trim(portaria_numero)) between 1 and 20),
  portaria_data date not null,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

-- Texto do papel timbrado. As imagens são anexos da entidade (brasao, cabecalho, rodape).
create table public.entidade_timbrado (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null unique references public.entidades (id),
  modelo text not null default 'centro' check (modelo in ('centro', 'esquerda', 'imagem')),
  linha2 text not null default '' check (length(linha2) <= 100),
  rodape text not null default '' check (length(rodape) <= 240),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

-- Um lugar só para arquivos. "dono" é o cadastro ou pedido a que pertence.
create table public.anexos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  dono_tipo text not null check (dono_tipo ~ '^[a-z_]+$'),
  dono_id uuid not null,
  categoria text not null check (categoria ~ '^[a-z_]+$'),
  nome_arquivo text not null check (length(trim(nome_arquivo)) between 1 and 200),
  tipo text not null check (tipo in ('application/pdf', 'image/png', 'image/jpeg')),
  tamanho integer not null check (tamanho between 1 and 10485760),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  caminho text not null unique,
  removido_em timestamptz,
  removido_por uuid,
  motivo_remocao text check (length(trim(motivo_remocao)) between 3 and 500),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check (starts_with(caminho, entidade_id::text || '/')),
  check ((removido_em is null) = (motivo_remocao is null))
);
create index anexos_dono_idx on public.anexos (entidade_id, dono_tipo, dono_id, categoria, criado_em desc);

-- Contador do protocolo, por entidade e ano. Sem acesso direto.
create table public.protocolos (
  entidade_id uuid not null references public.entidades (id),
  ano integer not null,
  ultimo integer not null,
  primary key (entidade_id, ano)
);

-- PDF emitido no timbrado. Depois de emitido nada muda; correção é versão nova.
create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  tipo text not null check (tipo ~ '^[a-z_]+$'),
  dono_tipo text not null check (dono_tipo ~ '^[a-z_]+$'),
  dono_id uuid not null,
  titulo text not null check (length(trim(titulo)) between 3 and 200),
  protocolo text not null,
  versao integer not null check (versao > 0),
  codigo text not null unique check (codigo ~ '^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$'),
  caminho text unique,
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  assinado_em timestamptz,
  assinado_por uuid,
  cancelado_em timestamptz,
  cancelado_por uuid,
  motivo_cancelamento text check (length(trim(motivo_cancelamento)) between 3 and 500),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (entidade_id, protocolo, versao),
  check (starts_with(caminho, entidade_id::text || '/')),
  check ((caminho is null) = (sha256 is null)),
  check ((cancelado_em is null) = (motivo_cancelamento is null))
);
create index documentos_dono_idx on public.documentos (entidade_id, dono_tipo, dono_id);

-- ---------------------------------------------------------------------------
-- Permissão por dono. Cada etapa nova acrescenta o seu tipo com "create or replace".
-- Dono desconhecido: ninguém vê nem anexa.
-- ---------------------------------------------------------------------------
create function app.pode_ver_anexo(p_dono_tipo text, p_dono_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual()
      -- As imagens do timbrado saem em todo documento; o resto é da administração.
      and (p_categoria in ('brasao', 'cabecalho', 'rodape') or app.tem_papel('administrador', 'controle_interno'))
  end, false)
$$;

create function app.pode_anexar(p_dono_tipo text, p_dono_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual() and app.tem_papel('administrador')
  end, false)
$$;

-- Quem pode mandar arquivo ao Storage (antes de ele ter dono).
create function app.pode_enviar_arquivo() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.tem_papel('administrador')
$$;

grant execute on function app.pode_ver_anexo(text, uuid, text), app.pode_anexar(text, uuid),
  app.pode_enviar_arquivo() to authenticated;

-- ---------------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------------

-- Anexo: a única mudança é a remoção, uma vez, com motivo.
create function app.anexo_so_remove() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.removido_em is not null or new.motivo_remocao is null then
    raise exception 'anexo não se altera' using errcode = '42501';
  end if;
  new.removido_em := now();
  new.removido_por := auth.uid();
  return new;
end
$$;
create trigger anexos_so_remove before update on public.anexos
  for each row execute function app.anexo_so_remove();

-- Documento: grava o PDF uma vez, assina uma vez, cancela uma vez.
create function app.documento_imutavel() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (old.caminho is not null and (new.caminho, new.sha256) is distinct from (old.caminho, old.sha256))
     or (old.assinado_em is not null and new.assinado_em is distinct from old.assinado_em)
     or (old.cancelado_em is not null
         and (new.cancelado_em, new.motivo_cancelamento) is distinct from (old.cancelado_em, old.motivo_cancelamento))
  then
    raise exception 'documento não se altera' using errcode = '42501';
  end if;
  if old.assinado_em is null and new.assinado_em is not null then
    if new.caminho is null or new.cancelado_em is not null then
      raise exception 'só se assina documento com PDF e não cancelado' using errcode = '42501';
    end if;
    new.assinado_em := now();
    new.assinado_por := auth.uid();
  end if;
  if old.cancelado_em is null and new.motivo_cancelamento is not null then
    new.cancelado_em := now();
    new.cancelado_por := auth.uid();
  end if;
  return new;
end
$$;
create trigger documentos_imutavel before update on public.documentos
  for each row execute function app.documento_imutavel();

-- Como app.auditar_alteracao, mas os argumentos dizem que colunas não entram na trilha.
create function app.auditar_sem() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fora text[] := coalesce(tg_argv::text[], '{}');
  v_antes jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) - v_fora end;
  v_depois jsonb := to_jsonb(new) - v_fora;
begin
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_tabela, alvo_id, antes, depois)
  values ((v_depois ->> 'entidade_id')::uuid, auth.uid(), tg_table_name || '.' || lower(tg_op),
          tg_table_name, v_depois ->> 'id', v_antes, v_depois);
  return null;
end
$$;
create trigger auditar after insert or update on public.entidade_dados for each row
  execute function app.auditar_sem('responsavel_nome', 'responsavel_cpf', 'responsavel_email', 'responsavel_telefone');
create trigger auditar after insert or update on public.entidade_timbrado for each row
  execute function app.auditar_sem();
create trigger auditar after insert or update on public.anexos for each row
  execute function app.auditar_sem('nome_arquivo');
create trigger auditar after insert or update on public.documentos for each row
  execute function app.auditar_sem('titulo');

-- ---------------------------------------------------------------------------
-- Funções chamadas pelo app
-- ---------------------------------------------------------------------------

-- Nome e CNPJ pelo administrador. Tipo, município, sigla e situação continuam da equipe FROTTA.
create function public.alterar_identificacao(p_nome text, p_cnpj text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not app.tem_papel('administrador') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.entidades set nome = p_nome, cnpj = p_cnpj
  where id = v_entidade and (nome, cnpj) is distinct from (p_nome, p_cnpj);
end
$$;

-- Protocolo, código de conferência e versão vêm do banco.
-- Com p_protocolo, emite a versão seguinte do mesmo documento.
create function public.emitir_documento(
  p_tipo text, p_dono_tipo text, p_dono_id uuid, p_titulo text, p_protocolo text default null
) returns public.documentos
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_ano integer := extract(year from now() at time zone 'America/Fortaleza');
  v_protocolo text := p_protocolo;
  v_versao integer := 1;
  v_numero integer;
  v_hex text := upper(replace(gen_random_uuid()::text, '-', ''));
  v_doc public.documentos;
begin
  if v_entidade is null or not app.pode_anexar(p_dono_tipo, p_dono_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_protocolo is null then
    insert into public.protocolos as p (entidade_id, ano, ultimo) values (v_entidade, v_ano, 1)
    on conflict (entidade_id, ano) do update set ultimo = p.ultimo + 1
    returning ultimo into v_numero;
    select sigla || '-' || v_ano || '-' || lpad(v_numero::text, 6, '0') into v_protocolo
    from public.entidades where id = v_entidade;
  else
    perform pg_advisory_xact_lock(hashtextextended(v_entidade::text || v_protocolo, 2));
    select max(versao) + 1 into v_versao from public.documentos
    where entidade_id = v_entidade and protocolo = v_protocolo
      and tipo = p_tipo and dono_tipo = p_dono_tipo and dono_id = p_dono_id;
    if v_versao is null then
      raise exception 'documento não encontrado' using errcode = 'P0002';
    end if;
  end if;
  insert into public.documentos (entidade_id, tipo, dono_tipo, dono_id, titulo, protocolo, versao, codigo)
  values (v_entidade, p_tipo, p_dono_tipo, p_dono_id, p_titulo, v_protocolo, v_versao,
          substr(v_hex, 1, 4) || '-' || substr(v_hex, 5, 4) || '-' || substr(v_hex, 9, 4))
  returning * into v_doc;
  return v_doc;
end
$$;

revoke execute on function public.alterar_identificacao(text, text),
  public.emitir_documento(text, text, uuid, text, text) from public, anon;
grant execute on function public.alterar_identificacao(text, text),
  public.emitir_documento(text, text, uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS e GRANTs. Sem DELETE.
-- ---------------------------------------------------------------------------
alter table public.entidade_dados enable row level security;
alter table public.entidade_timbrado enable row level security;
alter table public.anexos enable row level security;
alter table public.protocolos enable row level security;
alter table public.documentos enable row level security;

grant select,
  insert (entidade_id, codigo_sim, responsavel_nome, responsavel_cargo, responsavel_cpf, responsavel_email,
          responsavel_telefone, portaria_numero, portaria_data),
  update (entidade_id, codigo_sim, responsavel_nome, responsavel_cargo, responsavel_cpf, responsavel_email,
          responsavel_telefone, portaria_numero, portaria_data)
  on public.entidade_dados to authenticated;
create policy entidade_dados_le on public.entidade_dados for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (select app.tem_papel('administrador', 'controle_interno')));
create policy entidade_dados_inclui on public.entidade_dados for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));
create policy entidade_dados_altera on public.entidade_dados for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));

grant select, insert (entidade_id, modelo, linha2, rodape), update (entidade_id, modelo, linha2, rodape)
  on public.entidade_timbrado to authenticated;
create policy timbrado_le on public.entidade_timbrado for select to authenticated
  using (entidade_id = (select app.entidade_atual()));
create policy timbrado_inclui on public.entidade_timbrado for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));
create policy timbrado_altera on public.entidade_timbrado for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));

grant select,
  insert (entidade_id, dono_tipo, dono_id, categoria, nome_arquivo, tipo, tamanho, sha256, caminho),
  update (motivo_remocao) on public.anexos to authenticated;
create policy anexos_le on public.anexos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_anexo(dono_tipo, dono_id, categoria));
create policy anexos_inclui on public.anexos for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and app.pode_anexar(dono_tipo, dono_id));
create policy anexos_altera on public.anexos for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_anexar(dono_tipo, dono_id))
  with check (entidade_id = (select app.entidade_atual()) and app.pode_anexar(dono_tipo, dono_id));

-- Inclusão só por emitir_documento.
grant select, update (caminho, sha256, assinado_em, motivo_cancelamento) on public.documentos to authenticated;
create policy documentos_le on public.documentos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_anexo(dono_tipo, dono_id, tipo));
create policy documentos_altera on public.documentos for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_anexar(dono_tipo, dono_id))
  with check (entidade_id = (select app.entidade_atual()) and app.pode_anexar(dono_tipo, dono_id));

-- ---------------------------------------------------------------------------
-- Storage: balde privado, pasta com o id da entidade. Sem UPDATE: arquivo não se troca.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anexos', 'anexos', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg']);

create policy anexos_envia on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select app.entidade_atual())::text
              and (select app.pode_enviar_arquivo()));
-- As subconsultas passam pelo RLS de anexos e documentos: quem não vê o registro não vê o arquivo.
create policy anexos_baixa on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select app.entidade_atual())::text
         and (owner_id = (select auth.uid())::text
              or exists (select 1 from public.anexos a where a.caminho = objects.name)
              or exists (select 1 from public.documentos d where d.caminho = objects.name)));
-- Só o que foi recusado na conferência: enviado pela própria pessoa e sem registro.
create policy anexos_descarta on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select app.entidade_atual())::text
         and owner_id = (select auth.uid())::text
         and not exists (select 1 from public.anexos a where a.caminho = objects.name)
         and not exists (select 1 from public.documentos d where d.caminho = objects.name));
