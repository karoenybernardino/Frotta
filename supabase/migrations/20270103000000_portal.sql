-- Etapa 10a: Portal da Transparência (W01, W02, W05, W06).
-- Plano: docs/fases/etapa-10a-portal.md. Prova: supabase/tests/portal.test.sql.
-- Compatível com o app anterior: só acrescenta colunas e funções; custos_veiculos devolve o mesmo.
-- A função da 9a virou app.custos_veiculos_9a na 9b; public.custos_veiculos (com despesas) não muda.

alter table public.fornecedores add column endereco text not null default '' check (length(endereco) <= 120);
grant insert (endereco), update (endereco) on public.fornecedores to authenticated;

-- Pedido feito pelo cidadão no portal: CPF ou CNPJ de quem pede e protocolo.
alter table public.pedidos_lai
  add column documento text check (documento ~ '^([0-9]{11}|[0-9]{14})$'),
  add column protocolo text;
create unique index pedidos_lai_protocolo_idx on public.pedidos_lai (entidade_id, protocolo);

-- O brasão e o timbrado dos PDFs do portal são lidos pelo servidor, sem sessão.
grant select on public.entidade_timbrado, public.anexos to service_role;
drop trigger auditar on public.pedidos_lai;
create trigger auditar after insert or update on public.pedidos_lai for each row
  execute function app.auditar_sem('solicitante', 'contato', 'descricao', 'resposta', 'documento');

-- O cálculo de custo passa a servir também ao portal; quem confere o papel continua sendo a função de fora.
create function app.custos(p_entidade uuid, p_de date, p_ate date)
returns table (veiculo_id uuid, placa text, marca text, modelo text, secretaria text, situacao text, vinculacao text,
  combustivel numeric, manutencao numeric, locacao numeric, km integer, ultimo_uso date, manutencao_ano numeric, valor_mercado numeric)
language sql stable security definer set search_path = '' as $$
  with abast as (
    select a.veiculo_id as v, sum(a.valor_total) filter (where a.data between p_de and p_ate) as valor, max(a.data) as ultimo
    from public.abastecimentos a where a.entidade_id = p_entidade and a.cancelado_em is null group by 1
  ), manut as (
    select o.veiculo_id as v, sum(o.valor_total) filter (where o.data between p_de and p_ate) as valor,
      sum(o.valor_total) filter (where o.data between date_trunc('year', p_ate)::date and p_ate) as no_ano, max(o.data) as ultimo
    from public.os_veiculos o where o.entidade_id = p_entidade and o.cancelado_em is null group by 1
  ), leitura as (
    select x.v, x.d, x.km from (
      select a.veiculo_id as v, a.data as d, a.odometro as km from public.abastecimentos a
        where a.entidade_id = p_entidade and a.cancelado_em is null
      union all select l.veiculo_id, l.data, l.odometro from public.leituras l where l.entidade_id = p_entidade
      union all select t.veiculo_id, (t.saida_em at time zone 'America/Fortaleza')::date, t.odometro_saida
        from public.viagens t where t.entidade_id = p_entidade
      union all select t.veiculo_id, (t.retorno_em at time zone 'America/Fortaleza')::date, t.odometro_retorno
        from public.viagens t where t.entidade_id = p_entidade and t.retorno_em is not null
    ) x
  ), rodado as (
    select l.v, max(l.km) filter (where l.d between p_de and p_ate) - min(l.km) filter (where l.d between p_de and p_ate) as km from leitura l group by 1
  ), viagem as (
    select t.veiculo_id as v, max((coalesce(t.retorno_em, t.saida_em) at time zone 'America/Fortaleza')::date) as ultimo
    from public.viagens t where t.entidade_id = p_entidade group by 1
  ), rodado_total as (
    select r.v, coalesce(r.km, 0) as km from rodado r
  ), aluguel as (
    select l.veiculo_id as v, sum(case l.forma_cobranca
        when '1' then l.custo_unitario * coalesce(rt.km, 0)
        when '2' then l.custo_unitario * m.meses
        when '3' then l.custo_unitario * 2 * m.meses
        when '4' then round(l.custo_unitario * m.dias / 7, 2)
        when '5' then l.custo_unitario * m.dias
        else 0 end) as valor
    from public.locacoes l
    left join rodado_total rt on rt.v = l.veiculo_id
    cross join lateral (
      -- dias do período dentro do contrato; meses = dias / 30,4375, com 2 casas
      select greatest(least(p_ate, coalesce(l.fim, p_ate)) - greatest(p_de, l.data_contrato) + 1, 0) as dias,
        case when greatest(p_de, l.data_contrato) = date_trunc('month', greatest(p_de, l.data_contrato))::date
              and least(p_ate, coalesce(l.fim, p_ate)) = (date_trunc('month', least(p_ate, coalesce(l.fim, p_ate))) + interval '1 month - 1 day')::date
          then greatest(extract(year from age(least(p_ate, coalesce(l.fim, p_ate)) + 1, greatest(p_de, l.data_contrato))) * 12
                 + extract(month from age(least(p_ate, coalesce(l.fim, p_ate)) + 1, greatest(p_de, l.data_contrato))), 0)::numeric
          else round(greatest(least(p_ate, coalesce(l.fim, p_ate)) - greatest(p_de, l.data_contrato) + 1, 0) / 30.4375, 2) end as meses
    ) m
    where l.entidade_id = p_entidade group by 1
  )
  select s.id, s.placa, s.marca, s.modelo, s.uo_nome, s.situacao, s.vinculacao,
    coalesce(a.valor, 0), coalesce(mn.valor, 0), round(coalesce(al.valor, 0), 2), coalesce(r.km, 0),
    greatest(a.ultimo, mn.ultimo, vg.ultimo, ve.data_entrada), coalesce(mn.no_ano, 0), ve.valor_mercado
  from public.veiculos_situacao s
  join public.veiculos ve on ve.id = s.id
  left join abast a on a.v = s.id
  left join manut mn on mn.v = s.id
  left join rodado r on r.v = s.id
  left join viagem vg on vg.v = s.id
  left join aluguel al on al.v = s.id
  where s.entidade_id = p_entidade
$$;

create or replace function app.custos_veiculos_9a(p_de date, p_ate date)
returns table (veiculo_id uuid, placa text, marca text, modelo text, secretaria text, situacao text, vinculacao text,
  combustivel numeric, manutencao numeric, locacao numeric, km integer, ultimo_uso date, manutencao_ano numeric, valor_mercado numeric)
language plpgsql stable security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral', 'controle_interno', 'prefeito'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_de is null or p_ate is null or p_ate < p_de or p_ate - p_de > 1100 then
    raise exception 'Período inválido.' using errcode = 'P0001';
  end if;
  return query select * from app.custos(v_entidade, p_de, p_ate);
end
$$;

-- A entidade do CNPJ, só se o portal estiver ligado.
create function app.portal_entidade(p_cnpj text) returns uuid
language sql stable security definer set search_path = '' as $$
  select e.id from public.entidades e
  where e.cnpj = p_cnpj
    and (select d.ligado from public.portal_decisoes d where d.entidade_id = e.id order by d.decidido_em desc limit 1)
$$;

-- Leitura pública. Nulo quando o portal não existe ou está desligado. Nenhum dado de pessoa física
-- além do nome de fornecedor: sem CPF, endereço de pessoa física, motorista ou responsável.
create function public.portal_dados(p_cnpj text, p_recurso text, p_mes date default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_ent uuid := app.portal_entidade(p_cnpj);
  v_hoje date := app.hoje();
  v_mes date := date_trunc('month', coalesce(p_mes, app.hoje()))::date;
  v_fim date := (date_trunc('month', coalesce(p_mes, app.hoje())) + interval '1 month - 1 day')::date;
  v_r jsonb;
begin
  if v_ent is null then
    return null;
  end if;

  if p_recurso = 'entidade' then
    select jsonb_build_object('id', e.id, 'nome', e.nome, 'tipo', e.tipo, 'municipio', m.nome,
        'linha2', coalesce(t.linha2, ''), 'rodape', coalesce(t.rodape, ''), 'modelo', coalesce(t.modelo::text, 'centro'))
      into v_r
    from public.entidades e
    join public.municipios m on m.codigo = e.municipio_codigo
    left join public.entidade_timbrado t on t.entidade_id = e.id
    where e.id = v_ent;
    return v_r;

  elsif p_recurso = 'veiculos' then
    select jsonb_agg(to_jsonb(x) order by x.placa, x.modelo) into v_r from (
      select s.placa, s.marca, s.modelo, v.ano_fabricacao as ano, v.cor, v.combustivel, v.tipo_veiculo as tipo,
        s.uo_nome as secretaria, s.vinculacao as posse, s.situacao, s.finalidade, s.ultima_leitura as hodometro,
        exists (select 1 from public.os_veiculos ov join public.ordens_servico os on os.id = ov.os_id
                where ov.veiculo_id = s.id and ov.cancelado_em is null and os.situacao = 'aberta') as manutencao,
        (select l.numero || ', ' || l.nome_locador from public.locacoes l
          where l.veiculo_id = s.id and coalesce(l.fim, v_hoje) >= v_hoje order by l.data_contrato desc limit 1) as contrato
      from public.veiculos_situacao s
      join public.veiculos v on v.id = s.id
      where s.entidade_id = v_ent and coalesce(s.situacao, '1') in ('1', '3', '4')
    ) x;

  elsif p_recurso = 'fornecedores' then
    select jsonb_agg(to_jsonb(x) order by x.nome) into v_r from (
      select f.nome, f.tipo,
        case when f.tipo_doc = '1' then f.documento end as cnpj,
        case when f.tipo_doc = '1' then f.endereco end as endereco,
        (select string_agg(c.numero, ', ' order by c.numero) from public.contratos c
          where c.fornecedor_id = f.id and c.fim >= v_hoje) as contratos
      from public.fornecedores f
      where f.entidade_id = v_ent and f.ativo
    ) x;

  -- 36 meses, um registro por veículo e mês com movimento.
  -- shortcut: recalcula a cada visita; guardar o resultado do mês fechado se o portal ficar lento.
  elsif p_recurso = 'gastos' then
    select jsonb_agg(to_jsonb(x) order by x.mes, x.placa) into v_r from (
      select to_char(g.m, 'YYYY-MM') as mes, c.placa, c.marca || ' ' || c.modelo as veiculo, c.secretaria,
        c.combustivel, c.manutencao, c.locacao, c.km,
        case when k.abastecimentos >= 2 and k.litros_rodados > 0 and k.km_final > k.km_inicial then k.km_final - k.km_inicial end as km_consumo,
        case when k.abastecimentos >= 2 and k.litros_rodados > 0 and k.km_final > k.km_inicial then k.litros_rodados end as litros
      from generate_series(date_trunc('month', v_hoje) - interval '35 months', date_trunc('month', v_hoje), interval '1 month') as g(m)
      cross join lateral app.custos(v_ent, g.m::date, least((g.m + interval '1 month - 1 day')::date, v_hoje)) c
      left join public.consumo_veiculo_mes k on k.entidade_id = v_ent and k.veiculo_id = c.veiculo_id
        and k.referencia = to_char(g.m, 'YYYYMM')::integer
      where c.combustivel + c.manutencao + c.locacao > 0
    ) x;

  elsif p_recurso = 'abastecimentos' then
    select jsonb_agg(to_jsonb(x) order by x.data desc, x.placa) into v_r from (
      select a.data, v.placa, v.modelo, a.combustivel, a.quantidade, a.unidade_medida as unidade, a.valor_total as valor,
        a.odometro as hodometro, f.nome as posto
      from public.abastecimentos a
      join public.veiculos v on v.id = a.veiculo_id
      join public.fornecedores f on f.id = a.fornecedor_id
      where a.entidade_id = v_ent and a.cancelado_em is null and a.data between v_mes and v_fim
      order by a.data desc limit 5000
    ) x;

  elsif p_recurso = 'manutencoes' then
    select jsonb_agg(to_jsonb(x) order by x.data desc, x.placa) into v_r from (
      select o.data, v.placa, v.modelo, o.descricao as servico, f.nome as oficina, o.valor_total as valor,
        os.numero as ordem, os.empenho_numero as empenho
      from public.os_veiculos o
      join public.ordens_servico os on os.id = o.os_id
      join public.veiculos v on v.id = o.veiculo_id
      join public.fornecedores f on f.id = os.fornecedor_id
      where o.entidade_id = v_ent and o.cancelado_em is null and o.data between v_mes and v_fim
      order by o.data desc limit 5000
    ) x;

  elsif p_recurso = 'locacoes' then
    select jsonb_agg(to_jsonb(x) order by x.placa) into v_r from (
      select c.placa, c.modelo, l.nome_locador as locadora, l.numero as contrato, l.forma_cobranca as forma,
        l.custo_unitario as unitario, c.locacao as valor
      from app.custos(v_ent, v_mes, least(v_fim, v_hoje)) c
      join lateral (
        select * from public.locacoes y where y.veiculo_id = c.veiculo_id
          and y.data_contrato <= v_fim and coalesce(y.fim, v_fim) >= v_mes
        order by y.data_contrato desc limit 1
      ) l on true
    ) x;

  elsif p_recurso = 'contratos' then
    select jsonb_agg(to_jsonb(x) order by x.inicio desc, x.numero) into v_r from (
      -- postos, oficinas e administradoras: executado = o que foi lançado dentro da vigência
      select c.numero, f.nome as fornecedor, case when f.tipo_doc = '1' then f.documento end as cnpj, f.tipo, c.inicio, c.fim,
        coalesce((select sum(a.valor_total) from public.abastecimentos a
                   where a.fornecedor_id = f.id and a.cancelado_em is null and a.data between c.inicio and c.fim), 0)
        + coalesce((select sum(o.valor_total) from public.os_veiculos o join public.ordens_servico os on os.id = o.os_id
                   where os.fornecedor_id = f.id and o.cancelado_em is null and o.data between c.inicio and c.fim), 0) as executado
      from public.contratos c
      join public.fornecedores f on f.id = c.fornecedor_id
      where c.entidade_id = v_ent
      union all
      -- locação: o contrato vem de cada veículo locado
      select g.numero, g.nome_locador, g.cnpj, 'locadora', g.inicio, g.fim,
        coalesce((select sum(k.locacao) from app.custos(v_ent, g.inicio, greatest(least(coalesce(g.fim, v_hoje), v_hoje), g.inicio)) k
                   where k.veiculo_id = any (g.veiculos)), 0)
      from (
        select l.numero, l.nome_locador, max(case when l.tipo_doc_locador = '1' then l.doc_locador end) as cnpj,
          min(l.data_contrato) as inicio, max(l.fim) as fim, array_agg(l.veiculo_id) as veiculos
        from public.locacoes l where l.entidade_id = v_ent group by l.numero, l.nome_locador
      ) g
    ) x;

  else
    return null;
  end if;

  return coalesce(v_r, '[]'::jsonb);
end
$$;

-- Pedido da LAI pelo cidadão. Só o servidor do FROTTA chama (service_role): o limite por IP fica lá.
create function public.pedir_informacao(p_cnpj text, p_nome text, p_documento text, p_email text, p_assunto text, p_descricao text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ent uuid := app.portal_entidade(p_cnpj);
  v_ano text := to_char(app.hoje(), 'YYYY');
  v_protocolo text;
begin
  if v_ent is null then
    raise exception 'O portal está fora do ar. Procure a ouvidoria.' using errcode = 'P0001';
  end if;
  perform app.travar_numero(v_ent, 'lai');
  select 'LAI-' || v_ano || '-' || lpad((count(*) + 1)::text, 4, '0') into v_protocolo
  from public.pedidos_lai p where p.entidade_id = v_ent and p.protocolo like 'LAI-' || v_ano || '-%';
  insert into public.pedidos_lai (entidade_id, solicitante, canal, contato, assunto, descricao, recebido_em, documento, protocolo)
  values (v_ent, trim(p_nome), 'esic', trim(p_email), trim(p_assunto), trim(p_descricao), app.hoje(), p_documento, v_protocolo);
  return v_protocolo;
end
$$;

revoke execute on function app.custos(uuid, date, date), app.portal_entidade(text) from public, anon, authenticated;
revoke execute on function public.portal_dados(text, text, date) from public;
grant execute on function public.portal_dados(text, text, date) to anon, authenticated, service_role;
revoke execute on function public.pedir_informacao(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.pedir_informacao(text, text, text, text, text, text) to service_role;
