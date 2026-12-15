-- Etapa 6b: requerimento de correção de dado já enviado ao SIM.
-- Plano: docs/fases/etapa-6b-requerimento.md. Prova: supabase/tests/correcao_enviado.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta tabela e funções; nada do que existia muda.
-- O original nunca é alterado: a correção é um registro ao lado, com o antes e o depois.

create table public.correcoes_sim (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  tabela text not null check (tabela in ('994', '995')),
  original_id uuid not null,
  veiculo_id uuid not null,
  referencia integer not null check (referencia between 202001 and 210012), -- mês em que o original foi enviado
  antes jsonb not null check (jsonb_typeof(antes) = 'object'),
  depois jsonb not null check (jsonb_typeof(depois) = 'object'),
  motivo text not null check (length(trim(motivo)) between 20 and 500),
  situacao text not null default 'registrada' check (situacao in ('registrada', 'protocolada', 'aceita', 'recusada', 'retirada')),
  protocolo_tce text check (length(trim(protocolo_tce)) between 3 and 40),
  protocolo_data date,
  protocolado_em timestamptz,
  decisao_obs text check (length(trim(decisao_obs)) between 10 and 500),
  decidida_em timestamptz,
  decidida_por uuid,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  check ((situacao in ('protocolada', 'aceita', 'recusada')) = (protocolo_tce is not null and protocolo_data is not null)
         or situacao = 'retirada'),
  check ((situacao in ('aceita', 'recusada', 'retirada')) = (decidida_em is not null and decisao_obs is not null))
);
create unique index correcoes_sim_aberta on public.correcoes_sim (entidade_id, tabela, original_id)
  where situacao in ('registrada', 'protocolada');
create index correcoes_sim_entidade_idx on public.correcoes_sim (entidade_id, criado_em);
create index correcoes_sim_veiculo_idx on public.correcoes_sim (veiculo_id);

-- CPF e nome do servidor ficam em antes e depois: fora da trilha, como no abastecimento.
create trigger auditar after insert or update on public.correcoes_sim for each row
  execute function app.auditar_sem('antes', 'depois');

-- O lançamento já foi enviado? Mês entregue (6a) ou veio da importação como enviado.
create function app.lancamento_enviado(p_entidade uuid, p_referencia integer, p_ja_no_sim boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_ja_no_sim or exists (
    select 1 from public.fechamentos f
    where f.entidade_id = p_entidade and f.referencia = p_referencia and f.situacao = 'entregue')
$$;

-- Registra o requerimento. p_depois leva só os campos que mudam; o banco confere a lista e guarda o quadro completo.
create function public.registrar_correcao(p_tabela text, p_original uuid, p_depois jsonb, p_motivo text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_a public.abastecimentos;
  v_l public.os_veiculos;
  v_campos text[];
  v_linha jsonb;
  v_veiculo uuid;
  v_ref integer;
  v_antes jsonb := '{}';
  v_depois jsonb;
  v_k text;
  v_v text;
  v_mudou boolean := false;
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  if p_tabela = '994' then
    select * into v_a from public.abastecimentos where id = p_original and entidade_id = v_entidade;
    if v_a.id is null then raise exception 'lançamento não encontrado' using errcode = '42501'; end if;
    if v_a.cancelado_em is not null then
      raise exception 'Este lançamento foi cancelado.' using errcode = 'P0001';
    end if;
    v_campos := array['data', 'odometro', 'quantidade', 'preco_unitario', 'valor_total', 'cpf_responsavel', 'nome_responsavel'];
    v_linha := to_jsonb(v_a); v_veiculo := v_a.veiculo_id; v_ref := v_a.referencia;
    if not app.lancamento_enviado(v_entidade, v_ref, v_a.ja_no_sim) then
      raise exception 'Este lançamento ainda não foi enviado. Cancele e lance de novo.' using errcode = 'P0001';
    end if;
  elsif p_tabela = '995' then
    select * into v_l from public.os_veiculos where id = p_original and entidade_id = v_entidade;
    if v_l.id is null then raise exception 'lançamento não encontrado' using errcode = '42501'; end if;
    if v_l.cancelado_em is not null then
      raise exception 'Este lançamento foi cancelado.' using errcode = 'P0001';
    end if;
    v_campos := array['odometro', 'valor_total', 'descricao'];
    v_linha := to_jsonb(v_l); v_veiculo := v_l.veiculo_id; v_ref := v_l.referencia;
    if not app.lancamento_enviado(v_entidade, v_ref, v_l.ja_no_sim) then
      raise exception 'Este lançamento ainda não foi enviado. Cancele e lance de novo.' using errcode = 'P0001';
    end if;
  else
    raise exception 'Tabela não corrigível por requerimento.' using errcode = 'P0001';
  end if;

  if p_depois is null or jsonb_typeof(p_depois) <> 'object' then
    raise exception 'Informe os campos corrigidos.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 20 then
    raise exception 'Explique o motivo (pelo menos 20 letras).' using errcode = 'P0001';
  end if;

  v_depois := '{}';
  foreach v_k in array v_campos loop
    v_antes := v_antes || jsonb_build_object(v_k, v_linha -> v_k);
    v_depois := v_depois || jsonb_build_object(v_k, v_linha -> v_k);
  end loop;
  -- Só os campos da lista; qualquer outro (fornecedor, número da OS…) é recusado.
  for v_k in select jsonb_object_keys(p_depois) loop
    if not v_k = any (v_campos) then
      raise exception 'O campo % não muda por esta tela.', v_k using errcode = 'P0001';
    end if;
    v_v := p_depois ->> v_k;
    if v_v is null then
      raise exception 'Valor inválido em %.', v_k using errcode = 'P0001';
    end if;
    begin
      if v_k in ('odometro', 'quantidade', 'preco_unitario', 'valor_total') then
        if v_v::numeric <= 0 and v_k <> 'odometro' or v_v::numeric < 0 or (v_k = 'odometro' and v_v::numeric > 999999) then
          raise exception 'Valor inválido em %.', v_k using errcode = 'P0001';
        end if;
        v_mudou := v_mudou or v_v::numeric <> (v_antes ->> v_k)::numeric;
      elsif v_k = 'data' then
        v_mudou := v_mudou or v_v::date <> (v_antes ->> v_k)::date;
      elsif v_k = 'cpf_responsavel' then
        if not app.cpf_valido(v_v) then raise exception 'O CPF do servidor não é válido.' using errcode = 'P0001'; end if;
        v_mudou := v_mudou or v_v <> (v_antes ->> v_k);
      elsif v_k = 'nome_responsavel' then
        if length(trim(v_v)) not between 2 and 60 then raise exception 'O nome do servidor tem de 2 a 60 letras.' using errcode = 'P0001'; end if;
        v_mudou := v_mudou or trim(v_v) <> (v_antes ->> v_k);
      else
        if length(trim(v_v)) not between 1 and 255 then raise exception 'Descreva o serviço em até 255 letras.' using errcode = 'P0001'; end if;
        v_mudou := v_mudou or trim(v_v) <> (v_antes ->> v_k);
      end if;
    exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range then
      raise exception 'Valor inválido em %.', v_k using errcode = 'P0001';
    end;
    v_depois := v_depois || jsonb_build_object(v_k, case when v_k in ('odometro', 'quantidade', 'preco_unitario', 'valor_total')
      then to_jsonb(v_v::numeric) else to_jsonb(trim(v_v)) end);
  end loop;
  if not v_mudou then
    raise exception 'Nada mudou em relação ao que foi enviado.' using errcode = 'P0001';
  end if;

  begin
    insert into public.correcoes_sim (entidade_id, tabela, original_id, veiculo_id, referencia, antes, depois, motivo)
    values (v_entidade, p_tabela, p_original, v_veiculo, v_ref, v_antes, v_depois, trim(p_motivo))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Este lançamento já tem uma correção em aberto.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- Lê e trava a correção para mexer nela.
create function app.correcao_para_alterar(p_id uuid) returns public.correcoes_sim
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_c public.correcoes_sim;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_c from public.correcoes_sim where id = p_id and entidade_id = v_entidade for update;
  if v_c.id is null then
    raise exception 'correção não encontrada' using errcode = '42501';
  end if;
  return v_c;
end
$$;

create function public.protocolar_correcao(p_id uuid, p_protocolo text, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_c public.correcoes_sim := app.correcao_para_alterar(p_id);
begin
  if v_c.situacao <> 'registrada' then
    raise exception 'Esta correção já foi protocolada ou encerrada.' using errcode = 'P0001';
  end if;
  if p_protocolo is null or length(trim(p_protocolo)) not between 3 and 40 then
    raise exception 'Digite o número do protocolo do TCE (3 a 40 caracteres).' using errcode = 'P0001';
  end if;
  if p_data is null or p_data > (now() at time zone 'America/Fortaleza')::date
     or p_data < (v_c.criado_em at time zone 'America/Fortaleza')::date then
    raise exception 'A data do protocolo não pode ser antes do requerimento nem depois de hoje.' using errcode = 'P0001';
  end if;
  update public.correcoes_sim
  set situacao = 'protocolada', protocolo_tce = trim(p_protocolo), protocolo_data = p_data, protocolado_em = now()
  where id = p_id;
end
$$;

create function public.decidir_correcao(p_id uuid, p_aceita boolean, p_obs text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_c public.correcoes_sim := app.correcao_para_alterar(p_id);
begin
  if v_c.situacao <> 'protocolada' then
    raise exception 'Registre o protocolo do TCE antes da resposta.' using errcode = 'P0001';
  end if;
  if p_aceita is null or p_obs is null or length(trim(p_obs)) < 10 then
    raise exception 'Resuma a resposta do TCE (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.correcoes_sim
  set situacao = case when p_aceita then 'aceita' else 'recusada' end,
      decisao_obs = trim(p_obs), decidida_em = now(), decidida_por = auth.uid()
  where id = p_id;
end
$$;

create function public.desistir_correcao(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_c public.correcoes_sim := app.correcao_para_alterar(p_id);
begin
  if v_c.situacao not in ('registrada', 'protocolada') then
    raise exception 'Esta correção já foi encerrada.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.correcoes_sim
  set situacao = 'retirada', decisao_obs = trim(p_motivo), decidida_em = now(), decidida_por = auth.uid()
  where id = p_id;
end
$$;

revoke execute on function
  public.registrar_correcao(text, uuid, jsonb, text), public.protocolar_correcao(uuid, text, date),
  public.decidir_correcao(uuid, boolean, text), public.desistir_correcao(uuid, text) from public, anon;
grant execute on function
  public.registrar_correcao(text, uuid, jsonb, text), public.protocolar_correcao(uuid, text, date),
  public.decidir_correcao(uuid, boolean, text), public.desistir_correcao(uuid, text) to authenticated;

alter table public.correcoes_sim enable row level security;
grant select on public.correcoes_sim to authenticated;
create policy correcoes_sim_le on public.correcoes_sim for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral', 'controle_interno')));

alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos', 'fechamentos', 'pacotes_sim', 'correcoes_sim']));

-- Anexos e documentos da correção: o requerimento, o protocolo e a resposta do TCE.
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
    when 'abastecimento' then exists (select 1 from public.abastecimentos a where a.id = p_dono_id and app.pode_ver_veiculo(a.veiculo_id))
    when 'ordem_servico' then app.pode_ver_os(p_dono_id)
    when 'correcao' then app.tem_papel('gestor_geral', 'controle_interno')
      and exists (select 1 from public.correcoes_sim c where c.id = p_dono_id and c.entidade_id = app.entidade_atual())
    when 'fechamento' then app.tem_papel('gestor_geral', 'controle_interno')
      and exists (select 1 from public.fechamentos f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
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
    when 'abastecimento' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.abastecimentos a
                  where a.id = p_dono_id and a.entidade_id = app.entidade_atual() and a.cancelado_em is null)
    when 'ordem_servico' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.ordens_servico o
                  where o.id = p_dono_id and o.entidade_id = app.entidade_atual() and o.situacao <> 'cancelada')
    when 'correcao' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.correcoes_sim c
                  where c.id = p_dono_id and c.entidade_id = app.entidade_atual() and c.situacao <> 'retirada')
    when 'fechamento' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.fechamentos f
                  where f.id = p_dono_id and f.entidade_id = app.entidade_atual() and f.situacao <> 'reaberto')
  end, false)
$$;

