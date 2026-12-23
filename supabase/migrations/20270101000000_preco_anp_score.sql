-- Etapa 9c: preço pago × ANP (T47) e score de motoristas (T23).
-- Plano: docs/fases/etapa-9c-preco-score-whatsapp.md. Prova: supabase/tests/preco_score.test.sql.
-- Compatível com o app anterior: só acrescenta tabela e funções.

-- Dado público da ANP, igual para todos os clientes: sem entidade_id. Só a equipe FROTTA carrega.
create table public.precos_anp (
  id uuid primary key default gen_random_uuid(),
  data_inicial date not null,
  data_final date not null,
  nivel text not null check (nivel in ('estado', 'municipio')),
  municipio text not null check (municipio ~ '^[A-Z '']{3,60}$'),
  produto text not null check (produto ~ '^[A-Z0-9 ]{3,40}$'),
  preco_medio numeric(8, 2) not null check (preco_medio > 0),
  preco_maximo numeric(8, 2) not null check (preco_maximo > 0),
  criado_em timestamptz not null default now(),
  unique (data_inicial, nivel, municipio, produto),
  check (data_final >= data_inicial)
);
alter table public.precos_anp enable row level security;
grant select on public.precos_anp to authenticated;
create policy precos_anp_le on public.precos_anp for select to authenticated using (true);

-- Semana de 22 a 28/11/2026 (docs/dados/anp-ceara-semana-2026-11-22.csv).
insert into public.precos_anp (data_inicial, data_final, nivel, municipio, produto, preco_medio, preco_maximo) values
  ('2026-11-22', '2026-11-28', 'estado', 'CEARA', 'ETANOL HIDRATADO', 4.94, 6.19),
  ('2026-11-22', '2026-11-28', 'estado', 'CEARA', 'GASOLINA ADITIVADA', 7.04, 7.99),
  ('2026-11-22', '2026-11-28', 'estado', 'CEARA', 'GASOLINA COMUM', 6.88, 7.55),
  ('2026-11-22', '2026-11-28', 'estado', 'CEARA', 'GNV', 5.55, 5.55),
  ('2026-11-22', '2026-11-28', 'estado', 'CEARA', 'OLEO DIESEL', 7.7, 8.3),
  ('2026-11-22', '2026-11-28', 'estado', 'CEARA', 'OLEO DIESEL S10', 7.26, 8.4),
  ('2026-11-22', '2026-11-28', 'municipio', 'CANINDE', 'ETANOL HIDRATADO', 5.23, 5.47),
  ('2026-11-22', '2026-11-28', 'municipio', 'CANINDE', 'GASOLINA ADITIVADA', 6.57, 6.7),
  ('2026-11-22', '2026-11-28', 'municipio', 'CANINDE', 'GASOLINA COMUM', 6.49, 6.65),
  ('2026-11-22', '2026-11-28', 'municipio', 'CANINDE', 'OLEO DIESEL S10', 7.46, 7.59),
  ('2026-11-22', '2026-11-28', 'municipio', 'CAUCAIA', 'ETANOL HIDRATADO', 4.85, 4.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'CAUCAIA', 'GASOLINA ADITIVADA', 6.93, 7.29),
  ('2026-11-22', '2026-11-28', 'municipio', 'CAUCAIA', 'GASOLINA COMUM', 6.67, 6.98),
  ('2026-11-22', '2026-11-28', 'municipio', 'CAUCAIA', 'GNV', 5.55, 5.55),
  ('2026-11-22', '2026-11-28', 'municipio', 'CAUCAIA', 'OLEO DIESEL S10', 6.97, 7.25),
  ('2026-11-22', '2026-11-28', 'municipio', 'CRATEUS', 'ETANOL HIDRATADO', 5.8, 6.19),
  ('2026-11-22', '2026-11-28', 'municipio', 'CRATEUS', 'GASOLINA ADITIVADA', 6.62, 7.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'CRATEUS', 'GASOLINA COMUM', 6.47, 7.55),
  ('2026-11-22', '2026-11-28', 'municipio', 'CRATEUS', 'OLEO DIESEL', 7.26, 7.89),
  ('2026-11-22', '2026-11-28', 'municipio', 'CRATEUS', 'OLEO DIESEL S10', 7.55, 8.4),
  ('2026-11-22', '2026-11-28', 'municipio', 'FORTALEZA', 'ETANOL HIDRATADO', 4.91, 5.09),
  ('2026-11-22', '2026-11-28', 'municipio', 'FORTALEZA', 'GASOLINA ADITIVADA', 7.12, 7.37),
  ('2026-11-22', '2026-11-28', 'municipio', 'FORTALEZA', 'GASOLINA COMUM', 6.97, 7.19),
  ('2026-11-22', '2026-11-28', 'municipio', 'FORTALEZA', 'GNV', 5.55, 5.55),
  ('2026-11-22', '2026-11-28', 'municipio', 'FORTALEZA', 'OLEO DIESEL S10', 7.1, 7.39),
  ('2026-11-22', '2026-11-28', 'municipio', 'ICO', 'ETANOL HIDRATADO', 5.66, 5.89),
  ('2026-11-22', '2026-11-28', 'municipio', 'ICO', 'GASOLINA ADITIVADA', 7.14, 7.29),
  ('2026-11-22', '2026-11-28', 'municipio', 'ICO', 'GASOLINA COMUM', 7.08, 7.19),
  ('2026-11-22', '2026-11-28', 'municipio', 'ICO', 'OLEO DIESEL', 8.06, 8.3),
  ('2026-11-22', '2026-11-28', 'municipio', 'ICO', 'OLEO DIESEL S10', 7.93, 7.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'IGUATU', 'ETANOL HIDRATADO', 5.07, 5.39),
  ('2026-11-22', '2026-11-28', 'municipio', 'IGUATU', 'GASOLINA ADITIVADA', 7.31, 7.39),
  ('2026-11-22', '2026-11-28', 'municipio', 'IGUATU', 'GASOLINA COMUM', 7.28, 7.29),
  ('2026-11-22', '2026-11-28', 'municipio', 'IGUATU', 'OLEO DIESEL', 7.89, 8.09),
  ('2026-11-22', '2026-11-28', 'municipio', 'IGUATU', 'OLEO DIESEL S10', 7.91, 8.29),
  ('2026-11-22', '2026-11-28', 'municipio', 'ITAPIPOCA', 'ETANOL HIDRATADO', 5.58, 5.88),
  ('2026-11-22', '2026-11-28', 'municipio', 'ITAPIPOCA', 'GASOLINA ADITIVADA', 7.22, 7.28),
  ('2026-11-22', '2026-11-28', 'municipio', 'ITAPIPOCA', 'GASOLINA COMUM', 7.18, 7.2),
  ('2026-11-22', '2026-11-28', 'municipio', 'ITAPIPOCA', 'OLEO DIESEL S10', 7.87, 7.95),
  ('2026-11-22', '2026-11-28', 'municipio', 'JUAZEIRO DO NORTE', 'ETANOL HIDRATADO', 5.08, 5.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'JUAZEIRO DO NORTE', 'GASOLINA ADITIVADA', 6.51, 6.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'JUAZEIRO DO NORTE', 'GASOLINA COMUM', 6.35, 6.55),
  ('2026-11-22', '2026-11-28', 'municipio', 'JUAZEIRO DO NORTE', 'OLEO DIESEL', 7.16, 7.55),
  ('2026-11-22', '2026-11-28', 'municipio', 'JUAZEIRO DO NORTE', 'OLEO DIESEL S10', 7.5, 7.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'LIMOEIRO DO NORTE', 'ETANOL HIDRATADO', 5.45, 5.69),
  ('2026-11-22', '2026-11-28', 'municipio', 'LIMOEIRO DO NORTE', 'GASOLINA ADITIVADA', 6.71, 6.89),
  ('2026-11-22', '2026-11-28', 'municipio', 'LIMOEIRO DO NORTE', 'GASOLINA COMUM', 6.69, 6.89),
  ('2026-11-22', '2026-11-28', 'municipio', 'LIMOEIRO DO NORTE', 'OLEO DIESEL', 7.81, 7.89),
  ('2026-11-22', '2026-11-28', 'municipio', 'LIMOEIRO DO NORTE', 'OLEO DIESEL S10', 7.75, 7.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'QUIXADA', 'ETANOL HIDRATADO', 4.94, 4.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'QUIXADA', 'GASOLINA ADITIVADA', 6.71, 6.79),
  ('2026-11-22', '2026-11-28', 'municipio', 'QUIXADA', 'GASOLINA COMUM', 6.64, 6.99),
  ('2026-11-22', '2026-11-28', 'municipio', 'QUIXADA', 'OLEO DIESEL S10', 7.34, 7.68),
  ('2026-11-22', '2026-11-28', 'municipio', 'SOBRAL', 'ETANOL HIDRATADO', 5.34, 5.69),
  ('2026-11-22', '2026-11-28', 'municipio', 'SOBRAL', 'GASOLINA ADITIVADA', 7.26, 7.49),
  ('2026-11-22', '2026-11-28', 'municipio', 'SOBRAL', 'GASOLINA COMUM', 7.08, 7.19),
  ('2026-11-22', '2026-11-28', 'municipio', 'SOBRAL', 'OLEO DIESEL', 7.59, 7.59),
  ('2026-11-22', '2026-11-28', 'municipio', 'SOBRAL', 'OLEO DIESEL S10', 7.52, 7.69);

create trigger auditar after insert or update on public.precos_anp
  for each row execute function app.auditar_alteracao();

create function public.importar_precos_anp(p_linhas jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_total integer;
begin
  perform app.exigir_equipe('administrador', 'implantacao');
  if p_linhas is null or jsonb_typeof(p_linhas) <> 'array' or jsonb_array_length(p_linhas) not between 1 and 2000 then
    raise exception 'Envie de 1 a 2000 linhas.' using errcode = 'P0001';
  end if;
  insert into public.precos_anp (data_inicial, data_final, nivel, municipio, produto, preco_medio, preco_maximo)
  select l.data_inicial, l.data_final, l.nivel, l.municipio, l.produto, l.preco_medio, l.preco_maximo
  from jsonb_to_recordset(p_linhas) as l(data_inicial date, data_final date, nivel text, municipio text, produto text,
    preco_medio numeric, preco_maximo numeric)
  on conflict (data_inicial, nivel, municipio, produto) do update
    set data_final = excluded.data_final, preco_medio = excluded.preco_medio, preco_maximo = excluded.preco_maximo;
  get diagnostics v_total = row_count;
  return v_total;
end
$$;

-- Preço médio pago por semana da ANP (domingo a sábado), posto e combustível.
-- Referência: ANP do município; sem ela, do estado. Vale a última semana carregada até 21 dias antes.
-- Sem o papel certo, devolve vazio.
create function public.preco_anp(p_de date, p_ate date)
returns table (semana date, fornecedor_id uuid, posto text, combustivel text, litros numeric, preco numeric,
  anp numeric, nivel text, ultimo date)
language sql stable security definer set search_path = '' as $$
  with cidade as (
    select translate(upper(m.nome), 'ÁÀÂÃÉÊÍÓÔÕÚÇ', 'AAAAEEIOOOUC') as nome
    from public.entidades e join public.municipios m on m.codigo = e.municipio_codigo
    where e.id = app.entidade_atual()
  ), pago as (
    select a.data - extract(dow from a.data)::integer as semana, a.fornecedor_id as f, a.combustivel as c,
      sum(a.quantidade) as litros, round(sum(a.valor_total) / sum(a.quantidade), 2) as preco, max(a.data) as ultimo
    from public.abastecimentos a
    where a.entidade_id = app.entidade_atual() and a.cancelado_em is null and a.data between p_de and p_ate
      and coalesce(app.tem_papel('gestor_geral', 'controle_interno', 'fiscal_contrato'), false)
    group by 1, 2, 3
  )
  select p.semana, p.f, f.nome, p.c, p.litros, p.preco, r.preco_medio, r.nivel, p.ultimo
  from pago p
  join public.fornecedores f on f.id = p.f
  left join lateral (
    select x.preco_medio, x.nivel from public.precos_anp x
    where x.produto = any (case p.c when 'D' then array['OLEO DIESEL', 'OLEO DIESEL S10'] when 'G' then array['GASOLINA COMUM']
        when 'E' then array['ETANOL HIDRATADO'] when 'N' then array['GNV'] else array[]::text[] end)
      and x.data_inicial <= p.semana + 6 and x.data_final >= p.semana - 21
      and (x.nivel = 'estado' or x.municipio = (select nome from cidade))
    order by (x.nivel = 'municipio') desc, x.data_inicial desc, x.preco_medio desc
    limit 1
  ) r on true
  order by p.semana desc, f.nome, p.c
$$;

-- Ocorrências de cada condutor no período. A nota é calculada em src/lib/score.
-- Gestor e controle interno veem todos; o responsável, a secretaria dele; o motorista, só a própria linha.
create function public.score_motoristas(p_de date, p_ate date)
returns table (condutor_id uuid, nome text, secretaria text, multas integer, ocorrencias integer, atrasos integer, consumo integer)
language sql stable security definer set search_path = '' as $$
  with leituras as (
    select a.veiculo_id as v, a.data, a.quantidade,
      a.odometro - lag(a.odometro) over w as km, lag(a.data) over w as antes
    from public.abastecimentos a
    where a.entidade_id = app.entidade_atual() and a.cancelado_em is null and a.unidade_medida = '1'
      and a.data between p_de - 180 and p_ate
    window w as (partition by a.veiculo_id order by a.data, a.hora, a.odometro)
  ), media as (
    select l.v, avg(l.km / l.quantidade) as kml from leituras l where l.km > 0 group by l.v having count(*) >= 3
  ), ruins as (
    select (array_agg(t.condutor_id))[1] as c
    from leituras l
    join media m on m.v = l.v
    join public.viagens t on t.veiculo_id = l.v and t.entidade_id = app.entidade_atual()
      and (t.saida_em at time zone 'America/Fortaleza')::date between l.antes and l.data
    where l.data >= p_de and l.km > 0 and l.km / l.quantidade < m.kml * 0.8
    group by l.v, l.data, l.km, l.quantidade
    having count(distinct t.condutor_id) = 1
  )
  select c.id, c.nome, u.nome,
    (select count(*)::integer from public.multas x where x.condutor_id = c.id and x.data between p_de and p_ate and x.situacao <> 'recurso'),
    (select count(*)::integer from public.ocorrencias o where o.condutor_id = c.id and o.tipo <> 'multa'
      and (o.ocorreu_em at time zone 'America/Fortaleza')::date between p_de and p_ate),
    (select count(*)::integer from public.viagens t join public.agendamentos g on g.id = t.agendamento_id
      where t.condutor_id = c.id and t.retorno_em >= g.fim + interval '30 minutes'
        and (t.retorno_em at time zone 'America/Fortaleza')::date between p_de and p_ate),
    (select count(*)::integer from ruins r where r.c = c.id)
  from public.condutores c
  join public.unidades u on u.id = c.unidade_id
  where c.entidade_id = app.entidade_atual() and c.ativo
    and (app.decide_na_unidade(c.unidade_id) or coalesce(app.tem_papel('controle_interno'), false) or c.id = app.meu_condutor())
$$;

revoke execute on function public.importar_precos_anp(jsonb), public.preco_anp(date, date), public.score_motoristas(date, date) from public, anon;
grant execute on function public.importar_precos_anp(jsonb), public.preco_anp(date, date), public.score_motoristas(date, date) to authenticated;
