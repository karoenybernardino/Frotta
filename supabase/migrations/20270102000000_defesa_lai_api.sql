-- Etapa 9d: LAI, pedidos dos titulares, chaves de API, exportação e pacote de defesa.
-- Plano: docs/fases/etapa-9d-defesa-lai-api.md. Prova: supabase/tests/lai_api.test.sql.
-- Compatível com o app anterior: só acrescenta tabelas e funções.

create table public.pedidos_lai (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  solicitante text not null check (length(trim(solicitante)) between 3 and 80),
  canal text not null check (canal in ('esic', 'ouvidoria', 'presencial', 'email')),
  contato text not null check (length(trim(contato)) between 3 and 120),
  assunto text not null check (length(trim(assunto)) between 8 and 120),
  descricao text not null check (length(trim(descricao)) between 15 and 1000),
  recebido_em date not null,
  prorrogacao text check (length(trim(prorrogacao)) between 15 and 500),
  decisao text check (decisao in ('atendido', 'parcial', 'negado')),
  resposta text check (length(trim(resposta)) between 15 and 2000),
  fundamento text check (length(trim(fundamento)) between 5 and 300),
  respondido_em timestamptz,
  criado_em timestamptz not null default now()
);
create index pedidos_lai_idx on public.pedidos_lai (entidade_id, recebido_em desc);

create table public.pedidos_titular (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  titular text not null check (length(trim(titular)) between 3 and 80),
  tipo text not null check (tipo in ('acesso', 'correcao', 'portabilidade', 'eliminacao')),
  recebido_em date not null,
  situacao text not null default 'aberto' check (situacao in ('aberto', 'respondido', 'negado')),
  resposta text check (length(trim(resposta)) between 20 and 2000),
  respondido_em timestamptz,
  criado_em timestamptz not null default now()
);
create index pedidos_titular_idx on public.pedidos_titular (entidade_id, recebido_em desc);

create table public.chaves_api (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  nome text not null check (length(trim(nome)) between 4 and 60),
  prefixo text not null check (length(prefixo) between 4 and 12),
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  criado_em timestamptz not null default now(),
  ultimo_uso timestamptz,
  revogada_em timestamptz
);
create index chaves_api_idx on public.chaves_api (entidade_id);

alter table public.pedidos_lai enable row level security;
alter table public.pedidos_titular enable row level security;
alter table public.chaves_api enable row level security;
grant select on public.pedidos_lai, public.pedidos_titular to authenticated;
-- O hash não sai nem para o administrador.
grant select (id, entidade_id, nome, prefixo, criado_em, ultimo_uso, revogada_em) on public.chaves_api to authenticated;

create policy pedidos_lai_le on public.pedidos_lai for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral', 'controle_interno')));
create policy pedidos_titular_le on public.pedidos_titular for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador', 'controle_interno')));
create policy chaves_api_le on public.chaves_api for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador')));

create trigger auditar after insert or update on public.pedidos_lai for each row
  execute function app.auditar_sem('solicitante', 'contato', 'descricao', 'resposta');
create trigger auditar after insert or update on public.pedidos_titular for each row
  execute function app.auditar_sem('titular', 'resposta');
create trigger auditar after insert or update of nome, revogada_em on public.chaves_api for each row
  execute function app.auditar_sem('hash');

-- A entidade de quem chama, se tiver um dos papéis; senão, recusa.
create function app.entidade_com_papel(variadic p_papeis public.papel[]) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel(variadic p_papeis), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return v_entidade;
end
$$;

create function public.registrar_pedido_lai(p_solicitante text, p_canal text, p_contato text, p_assunto text, p_descricao text, p_recebido date) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('gestor_geral', 'controle_interno'); v_id uuid;
begin
  if p_recebido is null or p_recebido > app.hoje() then
    raise exception 'A data de recebimento não pode ser futura.' using errcode = 'P0001';
  end if;
  insert into public.pedidos_lai (entidade_id, solicitante, canal, contato, assunto, descricao, recebido_em)
  values (v_entidade, trim(p_solicitante), p_canal, trim(p_contato), trim(p_assunto), trim(p_descricao), p_recebido)
  returning id into v_id;
  return v_id;
end
$$;

create function public.prorrogar_pedido_lai(p_id uuid, p_justificativa text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('gestor_geral', 'controle_interno');
begin
  if p_justificativa is null or length(trim(p_justificativa)) not between 15 and 500 then
    raise exception 'Escreva de 15 a 500 letras.' using errcode = 'P0001';
  end if;
  update public.pedidos_lai set prorrogacao = trim(p_justificativa)
  where id = p_id and entidade_id = v_entidade and prorrogacao is null and decisao is null;
  if not found then
    raise exception 'Este pedido já foi prorrogado ou respondido.' using errcode = 'P0001';
  end if;
end
$$;

create function public.responder_pedido_lai(p_id uuid, p_decisao text, p_resposta text, p_fundamento text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('gestor_geral', 'controle_interno');
begin
  if p_decisao is null or p_decisao not in ('atendido', 'parcial', 'negado') then
    raise exception 'Escolha a decisão.' using errcode = 'P0001';
  end if;
  if p_resposta is null or length(trim(p_resposta)) not between 15 and 2000 then
    raise exception 'Escreva a resposta com pelo menos 15 letras.' using errcode = 'P0001';
  end if;
  if p_decisao <> 'atendido' and length(trim(coalesce(p_fundamento, ''))) < 5 then
    raise exception 'Informe o fundamento legal do que foi negado.' using errcode = 'P0001';
  end if;
  update public.pedidos_lai set decisao = p_decisao, resposta = trim(p_resposta),
    fundamento = case when p_decisao = 'atendido' then null else trim(p_fundamento) end, respondido_em = now()
  where id = p_id and entidade_id = v_entidade and decisao is null;
  if not found then
    raise exception 'Este pedido já foi respondido.' using errcode = 'P0001';
  end if;
end
$$;

create function public.registrar_pedido_titular(p_titular text, p_tipo text, p_recebido date) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('administrador', 'controle_interno'); v_id uuid;
begin
  if p_recebido is null or p_recebido > app.hoje() then
    raise exception 'A data de recebimento não pode ser futura.' using errcode = 'P0001';
  end if;
  insert into public.pedidos_titular (entidade_id, titular, tipo, recebido_em)
  values (v_entidade, trim(p_titular), p_tipo, p_recebido) returning id into v_id;
  return v_id;
end
$$;

create function public.responder_pedido_titular(p_id uuid, p_situacao text, p_resposta text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('administrador', 'controle_interno');
begin
  if p_situacao is null or p_situacao not in ('respondido', 'negado') then
    raise exception 'Escolha a situação.' using errcode = 'P0001';
  end if;
  if p_resposta is null or length(trim(p_resposta)) not between 20 and 2000 then
    raise exception 'Escreva pelo menos 20 letras.' using errcode = 'P0001';
  end if;
  update public.pedidos_titular set situacao = p_situacao, resposta = trim(p_resposta), respondido_em = now()
  where id = p_id and entidade_id = v_entidade and situacao = 'aberto';
  if not found then
    raise exception 'Este pedido já foi respondido.' using errcode = 'P0001';
  end if;
end
$$;

-- Quem abriu CPF e CNH de quem (a trilha é gravada por ver_documentos_condutor).
create function public.lgpd_consultas() returns table (quando timestamptz, quem text, titular text)
language plpgsql stable security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('administrador', 'controle_interno');
begin
  return query
    select a.criado_em, u.nome, c.nome from public.auditoria a
    left join public.usuarios u on u.id = a.usuario_id
    left join public.condutores c on c.id::text = a.alvo_id and c.entidade_id = v_entidade
    where a.entidade_id = v_entidade and a.acao = 'cpf.consultado'
    order by a.criado_em desc limit 500;
end
$$;

create function public.criar_chave_api(p_nome text, p_prefixo text, p_hash text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('administrador'); v_id uuid;
begin
  if p_nome is null or length(trim(p_nome)) not between 4 and 60 then
    raise exception 'Dê um nome com pelo menos 4 letras.' using errcode = 'P0001';
  end if;
  insert into public.chaves_api (entidade_id, nome, prefixo, hash)
  values (v_entidade, trim(p_nome), p_prefixo, p_hash) returning id into v_id;
  return v_id;
end
$$;

create function public.revogar_chave_api(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('administrador');
begin
  update public.chaves_api set revogada_em = now() where id = p_id and entidade_id = v_entidade and revogada_em is null;
  if not found then
    raise exception 'Esta chave já foi revogada.' using errcode = 'P0001';
  end if;
end
$$;

-- Só o servidor chama, com o SHA-256 da chave recebida. Nulo = chave inválida. Nenhum dado de pessoa.
create function public.api_ler(p_hash text, p_recurso text, p_pagina integer default 1) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid;
  v_pula integer := (greatest(coalesce(p_pagina, 1), 1) - 1) * 1000;
begin
  update public.chaves_api k set ultimo_uso = now() where k.hash = p_hash and k.revogada_em is null returning k.entidade_id into v_entidade;
  if v_entidade is null then
    return null;
  end if;
  return coalesce(case p_recurso
    when 'veiculos' then (select jsonb_agg(to_jsonb(x)) from (
      select v.id, v.placa, v.marca, v.modelo, v.ano_modelo, v.combustivel, v.vinculacao from public.veiculos v
      where v.entidade_id = v_entidade order by v.id limit 1000 offset v_pula) x)
    when 'abastecimentos' then (select jsonb_agg(to_jsonb(x)) from (
      select a.id, a.veiculo_id, a.data, a.odometro, a.combustivel, a.quantidade, a.preco_unitario, a.valor_total, f.nome as fornecedor
      from public.abastecimentos a join public.fornecedores f on f.id = a.fornecedor_id
      where a.entidade_id = v_entidade and a.cancelado_em is null order by a.data, a.id limit 1000 offset v_pula) x)
    when 'manutencoes' then (select jsonb_agg(to_jsonb(x)) from (
      select o.os_id, o.veiculo_id, o.data, o.valor_total from public.os_veiculos o
      where o.entidade_id = v_entidade and o.cancelado_em is null order by o.data, o.os_id limit 1000 offset v_pula) x)
    when 'despesas' then (select jsonb_agg(to_jsonb(x)) from (
      select d.id, d.veiculo_id, d.data, d.tipo, d.valor from public.despesas d
      where d.entidade_id = v_entidade and d.cancelado_em is null order by d.data, d.id limit 1000 offset v_pula) x)
  end, '[]'::jsonb);
end
$$;

-- Portabilidade: todas as linhas da entidade, tabela por tabela, sem hash de chave.
-- shortcut: tudo numa resposta só; entidade grande pede geração em segundo plano.
create function public.exportar_dados() returns table (tabela text, dados jsonb)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_com_papel('administrador');
  v_tabela text;
begin
  insert into public.auditoria (entidade_id, usuario_id, acao) values (v_entidade, auth.uid(), 'dados.exportados');
  tabela := 'entidades';
  select jsonb_agg(to_jsonb(e)) into dados from public.entidades e where e.id = v_entidade;
  return next;
  for v_tabela in
    select c.table_name from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'entidade_id' and c.table_name <> 'chaves_api'
    order by c.table_name
  loop
    tabela := v_tabela;
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - array(select k from jsonb_object_keys(to_jsonb(x)) k where k like ''%%hash%%'')), ''[]''::jsonb) from public.%I x where x.entidade_id = $1', v_tabela)
      into dados using v_entidade;
    return next;
  end loop;
end
$$;

create function public.registrar_defesa(p_alvo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('gestor_geral', 'controle_interno');
begin
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_id) values (v_entidade, auth.uid(), 'defesa.gerada', left(p_alvo, 64));
end
$$;

revoke execute on function public.registrar_pedido_lai(text, text, text, text, text, date), public.prorrogar_pedido_lai(uuid, text),
  public.responder_pedido_lai(uuid, text, text, text), public.registrar_pedido_titular(text, text, date),
  public.responder_pedido_titular(uuid, text, text), public.lgpd_consultas(), public.criar_chave_api(text, text, text),
  public.revogar_chave_api(uuid), public.api_ler(text, text, integer), public.exportar_dados(), public.registrar_defesa(text) from public, anon;
grant execute on function public.registrar_pedido_lai(text, text, text, text, text, date), public.prorrogar_pedido_lai(uuid, text),
  public.responder_pedido_lai(uuid, text, text, text), public.registrar_pedido_titular(text, text, date),
  public.responder_pedido_titular(uuid, text, text), public.lgpd_consultas(), public.criar_chave_api(text, text, text),
  public.revogar_chave_api(uuid), public.exportar_dados(), public.registrar_defesa(text) to authenticated;
grant execute on function public.api_ler(text, text, integer) to service_role;
