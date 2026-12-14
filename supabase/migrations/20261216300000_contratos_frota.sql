-- Etapa 3c: locação (990), cessão (991) e trava das leituras de hodômetro.
-- Plano: docs/fases/etapa-3c-locados-cedidos.md. Prova: supabase/tests/contratos_frota.test.sql.

create table public.locacoes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  veiculo_id uuid not null,
  cpf_gestor text not null check (cpf_gestor ~ '^[0-9]{11}$'),
  numero text not null check (length(trim(numero)) between 1 and 15),
  data_contrato date not null,
  tipo_doc_locador text not null check (tipo_doc_locador in ('1', '2')),
  doc_locador text not null check (doc_locador ~ '^([0-9]{11}|[0-9]{14})$'),
  nome_locador text not null check (length(trim(nome_locador)) between 2 and 60),
  forma_cobranca text not null check (forma_cobranca ~ '^[1-6]$'),
  custo_unitario numeric(12, 2) not null check (custo_unitario > 0),
  franquia_km integer check (franquia_km > 0),
  inclui_manutencao boolean not null default false,
  inclui_motorista boolean not null default false,
  inclui_combustivel boolean not null default false,
  fim date check (fim >= data_contrato),
  ja_no_sim boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (veiculo_id, numero),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id)
);
create index locacoes_entidade_idx on public.locacoes (entidade_id);

create table public.cessoes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  veiculo_id uuid not null,
  numero text not null check (length(trim(numero)) between 1 and 15),
  data_termo date not null,
  quem_cedeu text not null check (length(trim(quem_cedeu)) between 2 and 60),
  municipio_cedente text not null default '' check (municipio_cedente ~ '^([0-9]{3})?$'),
  inicio date not null,
  fim_previsto date not null,
  cpf_cessionario text not null check (cpf_cessionario ~ '^[0-9]{11}$'),
  nome_cessionario text not null check (length(trim(nome_cessionario)) between 2 and 60),
  objeto text not null check (length(trim(objeto)) between 5 and 255),
  ja_no_sim boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (veiculo_id, numero),
  check (fim_previsto >= inicio),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id)
);
create index cessoes_entidade_idx on public.cessoes (entidade_id);

-- Só veículo locado tem locação; só cedido tem termo. O argumento é o vínculo exigido.
create function app.exige_vinculo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.veiculos v where v.id = new.veiculo_id and v.vinculacao <> tg_argv[0]) then
    raise exception 'o vínculo do veículo não permite este contrato' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger locacoes_vinculo before insert or update on public.locacoes
  for each row execute function app.exige_vinculo('L');
create trigger cessoes_vinculo before insert or update on public.cessoes
  for each row execute function app.exige_vinculo('C');

-- O hodômetro só anda para a frente no tempo.
create function app.leitura_em_ordem() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1 from public.leituras l
    where l.veiculo_id = new.veiculo_id
      and ((l.data <= new.data and l.odometro > new.odometro) or (l.data >= new.data and l.odometro < new.odometro))
  ) then
    raise exception 'leitura fora de ordem' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger leituras_em_ordem before insert on public.leituras
  for each row execute function app.leitura_em_ordem();

create trigger auditar after insert or update on public.locacoes for each row
  execute function app.auditar_sem('cpf_gestor', 'doc_locador', 'nome_locador');
create trigger auditar after insert or update on public.cessoes for each row
  execute function app.auditar_sem('quem_cedeu', 'cpf_cessionario', 'nome_cessionario');

create or replace function app.pode_ver_anexo(p_dono_tipo text, p_dono_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual()
      and (p_categoria in ('brasao', 'cabecalho', 'rodape') or app.tem_papel('administrador', 'controle_interno'))
    when 'fornecedor' then app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')
      and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
    when 'veiculo' then app.pode_ver_veiculo(p_dono_id)
    when 'locacao' then exists (select 1 from public.locacoes l where l.id = p_dono_id and app.pode_ver_veiculo(l.veiculo_id))
    when 'cessao' then exists (select 1 from public.cessoes c where c.id = p_dono_id and app.pode_ver_veiculo(c.veiculo_id))
  end, false)
$$;

create or replace function app.pode_anexar(p_dono_tipo text, p_dono_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual() and app.tem_papel('administrador')
    when 'fornecedor' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
    when 'veiculo' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.veiculos v where v.id = p_dono_id and v.entidade_id = app.entidade_atual())
    when 'locacao' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.locacoes l where l.id = p_dono_id and l.entidade_id = app.entidade_atual())
    when 'cessao' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.cessoes c where c.id = p_dono_id and c.entidade_id = app.entidade_atual())
  end, false)
$$;

alter table public.locacoes enable row level security;
alter table public.cessoes enable row level security;

grant select,
  insert (entidade_id, veiculo_id, cpf_gestor, numero, data_contrato, tipo_doc_locador, doc_locador, nome_locador,
    forma_cobranca, custo_unitario, franquia_km, inclui_manutencao, inclui_motorista, inclui_combustivel, fim, ja_no_sim),
  update (cpf_gestor, numero, data_contrato, tipo_doc_locador, doc_locador, nome_locador, forma_cobranca,
    custo_unitario, franquia_km, inclui_manutencao, inclui_motorista, inclui_combustivel, fim, ja_no_sim)
  on public.locacoes to authenticated;
create policy locacoes_le on public.locacoes for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_veiculo(veiculo_id));
create policy locacoes_inclui on public.locacoes for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));
create policy locacoes_altera on public.locacoes for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));

grant select,
  insert (entidade_id, veiculo_id, numero, data_termo, quem_cedeu, municipio_cedente, inicio, fim_previsto,
    cpf_cessionario, nome_cessionario, objeto, ja_no_sim),
  update (numero, data_termo, quem_cedeu, municipio_cedente, inicio, fim_previsto, cpf_cessionario,
    nome_cessionario, objeto, ja_no_sim)
  on public.cessoes to authenticated;
create policy cessoes_le on public.cessoes for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_veiculo(veiculo_id));
create policy cessoes_inclui on public.cessoes for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));
create policy cessoes_altera on public.cessoes for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));
