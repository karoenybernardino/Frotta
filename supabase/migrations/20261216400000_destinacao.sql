-- Etapa 3d: destinação (992), baixa (993) e virada de exercício.
-- Plano: docs/fases/etapa-3d-destinacao-baixa-virada.md. Prova: supabase/tests/destinacao.test.sql.
-- As mensagens de erro P0001 vão para a tela: texto simples, sem dado de ninguém.

-- Maior hodômetro já registrado para o veículo até o dia.
create function app.ultima_leitura(p_veiculo uuid, p_ate date) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(
    (select v.odometro from public.veiculos v where v.id = p_veiculo),
    (select max(l.odometro) from public.leituras l where l.veiculo_id = p_veiculo and l.data <= p_ate),
    (select max(d.odometro) from public.destinacoes d where d.veiculo_id = p_veiculo and d.data_inclusao <= p_ate),
    (select max(b.odometro) from public.baixas b where b.veiculo_id = p_veiculo and b.data <= p_ate))
$$;

-- Trava o veículo da própria entidade para o gestor geral; devolve o vínculo.
create function app.travar_veiculo(p_veiculo uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_vinculo text;
begin
  if not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select vinculacao into v_vinculo from public.veiculos
  where id = p_veiculo and entidade_id = app.entidade_atual() for update;
  if v_vinculo is null then
    raise exception 'veículo não encontrado' using errcode = '42501';
  end if;
  return v_vinculo;
end
$$;

-- Parte comum a destinar e à mudança por baixa. Só as funções abaixo chamam.
create function app.incluir_destinacao(
  p_veiculo uuid, p_uo uuid, p_data date, p_odometro integer, p_finalidade text, p_rateio boolean
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_exercicio integer;
  v_id uuid;
begin
  select o.exercicio into v_exercicio from public.unidades_orcamentarias u
  join public.orgaos o on o.id = u.orgao_id
  where u.id = p_uo and u.entidade_id = v_entidade;
  if v_exercicio is null then
    raise exception 'Escolha a unidade orçamentária.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data > (now() at time zone 'America/Fortaleza')::date or extract(year from p_data) > v_exercicio then
    raise exception 'A data da inclusão não pode ser depois de hoje nem depois do ano da unidade.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.destinacoes d where d.veiculo_id = p_veiculo and d.exercicio > v_exercicio) then
    raise exception 'Este veículo já tem destinação em um ano mais novo.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.baixas b where b.veiculo_id = p_veiculo and (b.motivo = '5' or b.data > p_data)) then
    raise exception 'A data é anterior à última baixa, ou o veículo já foi alienado.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.destinacoes d
    where d.veiculo_id = p_veiculo and d.exercicio = v_exercicio
      and not exists (select 1 from public.baixas b where b.destinacao_id = d.id)
      and (not p_rateio or d.uo_id = p_uo or d.data_inclusao > p_data)
  ) then
    raise exception 'O veículo já tem destinação ativa. Dê baixa nela, ou marque o rateio com outra unidade e uma data não anterior.'
      using errcode = 'P0001';
  end if;
  if p_odometro is null or p_odometro < app.ultima_leitura(p_veiculo, p_data) then
    raise exception 'O hodômetro não pode ser menor que a última leitura.' using errcode = 'P0001';
  end if;
  insert into public.destinacoes (entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
  values (v_entidade, p_veiculo, p_uo, v_exercicio, p_data, p_odometro, p_finalidade,
    greatest(to_char(p_data, 'YYYYMM')::integer, v_exercicio * 100 + 1))
  returning id into v_id;
  return v_id;
end
$$;

create function public.destinar(
  p_veiculo uuid, p_uo uuid, p_data date, p_odometro integer, p_finalidade text, p_rateio boolean default false
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.travar_veiculo(p_veiculo);
  return app.incluir_destinacao(p_veiculo, p_uo, p_data, p_odometro, p_finalidade, p_rateio);
end
$$;

create function public.dar_baixa(
  p_destinacao uuid, p_data date, p_motivo text, p_odometro integer,
  p_nova_uo uuid default null, p_nova_finalidade text default null
) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_d public.destinacoes;
  v_vinculo text;
begin
  select * into v_d from public.destinacoes where id = p_destinacao and entidade_id = v_entidade;
  if v_d.id is null then
    raise exception 'destinação não encontrada' using errcode = '42501';
  end if;
  v_vinculo := app.travar_veiculo(v_d.veiculo_id);
  if exists (select 1 from public.baixas where destinacao_id = p_destinacao)
     or exists (select 1 from public.destinacoes d where d.veiculo_id = v_d.veiculo_id and d.exercicio > v_d.exercicio) then
    raise exception 'Esta destinação não está mais ativa.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data < v_d.data_inclusao or p_data > (now() at time zone 'America/Fortaleza')::date then
    raise exception 'A data da baixa fica entre a inclusão e hoje.' using errcode = 'P0001';
  end if;
  if p_odometro is null or p_odometro < app.ultima_leitura(v_d.veiculo_id, p_data) then
    raise exception 'O hodômetro não pode ser menor que a última leitura.' using errcode = 'P0001';
  end if;
  if (p_motivo = '1' and v_vinculo <> 'L') or (p_motivo = '4' and v_vinculo <> 'C')
     or (p_motivo in ('5', '6') and v_vinculo <> 'P') then
    raise exception 'Este motivo não serve para o vínculo do veículo.' using errcode = 'P0001';
  end if;

  if p_motivo in ('2', '3') then
    if (p_motivo = '2' and (p_nova_uo is null or p_nova_uo = v_d.uo_id))
       or (p_motivo = '3' and (p_nova_finalidade is null or p_nova_finalidade = v_d.finalidade)) then
      raise exception 'Informe a nova destinação: outra unidade, ou outra finalidade.' using errcode = 'P0001';
    end if;
    insert into public.baixas (entidade_id, veiculo_id, destinacao_id, data, motivo, odometro)
    values (v_entidade, v_d.veiculo_id, p_destinacao, p_data, p_motivo, p_odometro);
    perform app.incluir_destinacao(v_d.veiculo_id,
      case when p_motivo = '2' then p_nova_uo else v_d.uo_id end, p_data, p_odometro,
      coalesce(p_nova_finalidade, v_d.finalidade), true);
  elsif p_motivo in ('1', '4', '5', '6') then
    -- O veículo sai da frota em uso: encerra todas as destinações ativas (rateio).
    insert into public.baixas (entidade_id, veiculo_id, destinacao_id, data, motivo, odometro)
    select v_entidade, d.veiculo_id, d.id, p_data, p_motivo, p_odometro from public.destinacoes d
    where d.veiculo_id = v_d.veiculo_id and d.exercicio = v_d.exercicio and d.data_inclusao <= p_data
      and not exists (select 1 from public.baixas b where b.destinacao_id = d.id);
  else
    raise exception 'Escolha o motivo.' using errcode = 'P0001';
  end if;
end
$$;

-- Janeiro: repete no ano novo cada destinação ativa do anterior, com o hodômetro de 31/12.
-- p_itens: [{"destinacao_id": "...", "odometro": 123}]. Tudo ou nada; repetir não duplica.
create function public.virar_exercicio(p_ano integer, p_itens jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_corte date := make_date(p_ano - 1, 12, 31);
  v_d record;
  v_orgao uuid;
  v_uo uuid;
  v_odometro integer;
  v_total integer := 0;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_ano > extract(year from now() at time zone 'America/Fortaleza') then
    raise exception 'A virada só pode ser feita depois de 31 de dezembro.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_entidade::text, 3));

  for v_d in
    select d.id, d.veiculo_id, d.uo_id, d.data_inclusao, d.finalidade,
      u.codigo as uo_codigo, u.nome as uo_nome, u.tipo_adm, u.unidade_id, u.origem as uo_origem,
      o.codigo as orgao_codigo, o.nome as orgao_nome, o.origem as orgao_origem
    from public.destinacoes d
    join public.unidades_orcamentarias u on u.id = d.uo_id
    join public.orgaos o on o.id = u.orgao_id
    where d.entidade_id = v_entidade and d.exercicio = p_ano - 1
      and not exists (select 1 from public.baixas b where b.destinacao_id = d.id)
      -- Quem já tem destinação no ano novo (virada anterior ou lançada à mão) fica como está.
      -- O laço enxerga o banco de antes dele: as duas linhas de um rateio entram.
      and not exists (select 1 from public.destinacoes n where n.veiculo_id = d.veiculo_id and n.exercicio = p_ano)
  loop
    select (i ->> 'odometro')::integer into v_odometro from jsonb_array_elements(p_itens) i
    where i ->> 'destinacao_id' = v_d.id::text;
    if v_odometro is null or v_odometro < app.ultima_leitura(v_d.veiculo_id, v_corte) then
      raise exception 'Há hodômetro de 31/12 faltando ou menor que a última leitura.' using errcode = 'P0001';
    end if;

    insert into public.orgaos (entidade_id, exercicio, codigo, nome, origem)
    values (v_entidade, p_ano, v_d.orgao_codigo, v_d.orgao_nome, v_d.orgao_origem)
    on conflict do nothing;
    select id into v_orgao from public.orgaos
    where entidade_id = v_entidade and exercicio = p_ano and codigo = v_d.orgao_codigo;
    insert into public.unidades_orcamentarias (entidade_id, orgao_id, codigo, nome, tipo_adm, unidade_id, origem)
    values (v_entidade, v_orgao, v_d.uo_codigo, v_d.uo_nome, v_d.tipo_adm, v_d.unidade_id, v_d.uo_origem)
    on conflict do nothing;
    select id into v_uo from public.unidades_orcamentarias where orgao_id = v_orgao and codigo = v_d.uo_codigo;

    insert into public.destinacoes (entidade_id, veiculo_id, uo_id, exercicio, data_inclusao, odometro, finalidade, referencia)
    values (v_entidade, v_d.veiculo_id, v_uo, p_ano, v_d.data_inclusao, v_odometro, v_d.finalidade, p_ano * 100 + 1);
    v_total := v_total + 1;
  end loop;
  return v_total;
end
$$;

revoke execute on function public.destinar(uuid, uuid, date, integer, text, boolean),
  public.dar_baixa(uuid, date, text, integer, uuid, text), public.virar_exercicio(integer, jsonb) from public, anon;
grant execute on function public.destinar(uuid, uuid, date, integer, text, boolean),
  public.dar_baixa(uuid, date, text, integer, uuid, text), public.virar_exercicio(integer, jsonb) to authenticated;

-- Termos: dono "destinacao" e "baixa".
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
    when 'destinacao' then exists (select 1 from public.destinacoes d where d.id = p_dono_id and app.pode_ver_veiculo(d.veiculo_id))
    when 'baixa' then exists (select 1 from public.baixas b where b.id = p_dono_id and app.pode_ver_veiculo(b.veiculo_id))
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
    when 'destinacao' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.destinacoes d where d.id = p_dono_id and d.entidade_id = app.entidade_atual())
    when 'baixa' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.baixas b where b.id = p_dono_id and b.entidade_id = app.entidade_atual())
  end, false)
$$;
