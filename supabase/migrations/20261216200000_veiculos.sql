-- Etapa 3b: veículos, leituras de hodômetro e o esquema de destinação e baixa (funções na 3d).
-- Plano: docs/fases/etapa-3b-veiculos.md. Prova: supabase/tests/veiculos.test.sql.

create table public.veiculos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  municipio_codigo text not null default '' references public.municipios (codigo),
  -- Sem RENAVAM é máquina: controle interno, não vai ao SIM.
  renavam text check (renavam ~ '^[0-9]{11}$'),
  placa text check (placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  chassi text not null default '' check (length(chassi) <= 17),
  marca text not null check (length(trim(marca)) between 1 and 20),
  modelo text not null check (length(trim(modelo)) between 1 and 30),
  cor text not null default '' check (length(cor) <= 15),
  ano_fabricacao integer not null check (ano_fabricacao between 1900 and 2100),
  ano_modelo integer not null check (ano_modelo between 1900 and 2101),
  combustivel text not null check (combustivel ~ '^[GEDFNTLH]$'),
  tipo_veiculo text not null check (tipo_veiculo ~ '^[A-IZ]$'),
  tipo_doc_proprietario text not null default '1' check (tipo_doc_proprietario in ('1', '2')),
  doc_proprietario text not null default '' check (length(doc_proprietario) <= 25),
  nome_proprietario text not null default '' check (length(nome_proprietario) <= 60),
  cidade_emplacamento text not null default '' check (length(cidade_emplacamento) <= 20),
  uf_emplacamento text not null default '' check (uf_emplacamento ~ '^([A-Z]{2})?$'),
  vinculacao text not null check (vinculacao in ('P', 'L', 'C')),
  tombo text not null default '' check (length(tombo) <= 20),
  adesivado boolean not null default false,
  forma_aquisicao text not null default '' check (length(forma_aquisicao) <= 60),
  data_aquisicao date,
  nota_fiscal text not null default '' check (length(nota_fiscal) <= 30),
  valor_aquisicao numeric(12, 2) check (valor_aquisicao > 0),
  medidor text not null default 'km' check (medidor in ('km', 'h', '2')),
  odometro integer not null default 0 check (odometro between 0 and 999999),
  horimetro integer check (horimetro between 0 and 999999),
  capacidade_tanque integer check (capacidade_tanque between 1 and 9999),
  data_entrada date not null,
  ja_no_sim boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  check (renavam is null or (placa is not null and length(chassi) = 17 and cor <> '' and doc_proprietario <> ''
         and nome_proprietario <> '' and cidade_emplacamento <> '' and uf_emplacamento <> ''))
);
-- O 989 exige veículo único por município: Prefeitura e Câmara dividem o município.
create unique index veiculos_renavam_municipio on public.veiculos (municipio_codigo, renavam) where renavam is not null;
create index veiculos_entidade_idx on public.veiculos (entidade_id, placa);

create table public.leituras (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  veiculo_id uuid not null,
  data date not null,
  odometro integer not null check (odometro between 0 and 999999),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id)
);
create index leituras_veiculo_idx on public.leituras (veiculo_id, data);
create index leituras_entidade_idx on public.leituras (entidade_id);

create table public.destinacoes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  veiculo_id uuid not null,
  uo_id uuid not null,
  exercicio integer not null check (exercicio between 2020 and 2100),
  data_inclusao date not null,
  odometro integer not null check (odometro between 0 and 999999),
  finalidade text not null check (finalidade ~ '^[0-9]$'),
  referencia integer not null check (referencia between 202001 and 210012), -- mês da remessa
  ja_no_sim boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (veiculo_id, exercicio, uo_id, data_inclusao),
  unique (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (uo_id, entidade_id) references public.unidades_orcamentarias (id, entidade_id)
);
create index destinacoes_entidade_idx on public.destinacoes (entidade_id);
create index destinacoes_uo_idx on public.destinacoes (uo_id);

create table public.baixas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  veiculo_id uuid not null,
  destinacao_id uuid not null unique,
  data date not null,
  motivo text not null check (motivo ~ '^[1-6]$'),
  odometro integer not null check (odometro between 0 and 999999),
  ja_no_sim boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (destinacao_id, entidade_id) references public.destinacoes (id, entidade_id)
);
create index baixas_entidade_idx on public.baixas (entidade_id);
create index baixas_veiculo_idx on public.baixas (veiculo_id);

-- ---------------------------------------------------------------------------
-- Quem vê o veículo
-- ---------------------------------------------------------------------------
-- Destinação ativa, no ano mais recente, numa secretaria da pessoa.
create function app.veiculo_na_minha_unidade(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.destinacoes d
    join public.unidades_orcamentarias u on u.id = d.uo_id
    where d.veiculo_id = p_veiculo
      and d.exercicio = (select max(x.exercicio) from public.destinacoes x where x.veiculo_id = p_veiculo)
      and not exists (select 1 from public.baixas b where b.destinacao_id = d.id)
      and u.unidade_id in (select app.unidades_permitidas())
  )
$$;

create function app.pode_ver_veiculo(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.veiculos v
    where v.id = p_veiculo and v.entidade_id = app.entidade_atual()
      and (app.tem_papel('administrador', 'gestor_geral', 'controle_interno') or app.veiculo_na_minha_unidade(v.id))
  )
$$;
grant execute on function app.veiculo_na_minha_unidade(uuid), app.pode_ver_veiculo(uuid) to authenticated;

-- O município do veículo é sempre o da entidade.
create function app.veiculo_municipio() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.municipio_codigo := (select municipio_codigo from public.entidades where id = new.entidade_id);
  return new;
end
$$;
create trigger veiculos_municipio before insert on public.veiculos
  for each row execute function app.veiculo_municipio();

create trigger auditar after insert or update on public.veiculos for each row
  execute function app.auditar_sem('doc_proprietario', 'nome_proprietario');
create trigger auditar after insert or update on public.leituras for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.destinacoes for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.baixas for each row execute function app.auditar_sem();

-- ---------------------------------------------------------------------------
-- Situação derivada das destinações e baixas. security_invoker: vale o RLS de quem consulta.
-- ---------------------------------------------------------------------------
create view public.veiculos_situacao with (security_invoker = true) as
select v.id, v.entidade_id, v.renavam, v.placa, v.marca, v.modelo, v.vinculacao, v.combustivel, v.tipo_veiculo,
  v.medidor, v.horimetro,
  case
    when d.id is not null then case d.finalidade when '8' then '3' when '9' then '4' else '1' end
    when b.motivo = '1' then '6'
    when b.motivo = '4' then '7'
    when b.motivo = '5' then '5'
    when b.motivo = '6' then '2'
  end as situacao,
  d.finalidade, u.nome as uo_nome, o.nome as orgao_nome, u.unidade_id,
  greatest(v.odometro,
    (select max(l.odometro) from public.leituras l where l.veiculo_id = v.id),
    (select max(x.odometro) from public.destinacoes x where x.veiculo_id = v.id),
    (select max(x.odometro) from public.baixas x where x.veiculo_id = v.id)) as ultima_leitura
from public.veiculos v
left join lateral (
  select x.* from public.destinacoes x
  where x.veiculo_id = v.id
    and x.exercicio = (select max(y.exercicio) from public.destinacoes y where y.veiculo_id = v.id)
    and not exists (select 1 from public.baixas z where z.destinacao_id = x.id)
  order by x.data_inclusao desc, x.criado_em desc limit 1
) d on true
left join lateral (
  select x.motivo from public.baixas x where x.veiculo_id = v.id order by x.data desc, x.criado_em desc limit 1
) b on true
left join public.unidades_orcamentarias u on u.id = d.uo_id
left join public.orgaos o on o.id = u.orgao_id;
grant select on public.veiculos_situacao to authenticated;

-- ---------------------------------------------------------------------------
-- Anexos e documentos: dono novo "veiculo".
-- ---------------------------------------------------------------------------
create or replace function app.pode_ver_anexo(p_dono_tipo text, p_dono_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual()
      and (p_categoria in ('brasao', 'cabecalho', 'rodape') or app.tem_papel('administrador', 'controle_interno'))
    when 'fornecedor' then app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')
      and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
    when 'veiculo' then app.pode_ver_veiculo(p_dono_id)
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
  end, false)
$$;

-- ---------------------------------------------------------------------------
-- RLS e GRANTs. Sem DELETE. Destinação e baixa só por função (3d).
-- ---------------------------------------------------------------------------
alter table public.veiculos enable row level security;
alter table public.leituras enable row level security;
alter table public.destinacoes enable row level security;
alter table public.baixas enable row level security;

grant select,
  insert (entidade_id, renavam, placa, chassi, marca, modelo, cor, ano_fabricacao, ano_modelo, combustivel,
    tipo_veiculo, tipo_doc_proprietario, doc_proprietario, nome_proprietario, cidade_emplacamento, uf_emplacamento,
    vinculacao, tombo, adesivado, forma_aquisicao, data_aquisicao, nota_fiscal, valor_aquisicao, medidor, odometro,
    horimetro, capacidade_tanque, data_entrada, ja_no_sim),
  update (renavam, placa, chassi, marca, modelo, cor, ano_fabricacao, ano_modelo, combustivel,
    tipo_veiculo, tipo_doc_proprietario, doc_proprietario, nome_proprietario, cidade_emplacamento, uf_emplacamento,
    vinculacao, tombo, adesivado, forma_aquisicao, data_aquisicao, nota_fiscal, valor_aquisicao, medidor, odometro,
    horimetro, capacidade_tanque, data_entrada, ja_no_sim)
  on public.veiculos to authenticated;
create policy veiculos_le on public.veiculos for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.veiculo_na_minha_unidade(id)));
create policy veiculos_inclui on public.veiculos for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));
create policy veiculos_altera on public.veiculos for update to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')))
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));

grant select, insert (entidade_id, veiculo_id, data, odometro) on public.leituras to authenticated;
create policy leituras_le on public.leituras for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.veiculo_na_minha_unidade(veiculo_id)));
create policy leituras_inclui on public.leituras for insert to authenticated
  with check (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral')));

grant select on public.destinacoes, public.baixas to authenticated;
create policy destinacoes_le on public.destinacoes for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.veiculo_na_minha_unidade(veiculo_id)));
create policy baixas_le on public.baixas for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.veiculo_na_minha_unidade(veiculo_id)));
