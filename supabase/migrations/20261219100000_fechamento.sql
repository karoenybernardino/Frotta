-- Etapa 6a: fechamento do mês, entrega à contabilidade e pacote do SIM.
-- Plano: docs/fases/etapa-6a-fechamento-e-pacote.md. Prova: supabase/tests/fechamento.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta tabelas, funções e a trava do mês fechado; sem fechamento, nada muda.

-- Um fechamento por entidade e mês. "reaberto" fica como história; só um ativo por mês.
create table public.fechamentos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  referencia integer not null check (referencia between 202001 and 210012),
  situacao text not null default 'fechado' check (situacao in ('fechado', 'entregue', 'reaberto')),
  resumo jsonb not null check (jsonb_typeof(resumo) = 'array' and jsonb_array_length(resumo) <= 7),
  fechado_em timestamptz not null default now(),
  fechado_por uuid default auth.uid(),
  recebedor_nome text check (length(trim(recebedor_nome)) between 2 and 60),
  entrega_data date,
  entregue_em timestamptz,
  entregue_por uuid,
  reaberto_em timestamptz,
  reaberto_por uuid,
  motivo_reabertura text check (length(trim(motivo_reabertura)) between 10 and 300),
  unique (id, entidade_id),
  check ((situacao = 'entregue') = (entrega_data is not null and recebedor_nome is not null and entregue_em is not null)),
  check ((situacao = 'reaberto') = (reaberto_em is not null and motivo_reabertura is not null))
);
create unique index fechamentos_mes_ativo on public.fechamentos (entidade_id, referencia) where situacao <> 'reaberto';
create index fechamentos_entidade_idx on public.fechamentos (entidade_id, referencia);

-- Cada geração do .zip do mês. O arquivo não fica guardado: sai igual do dado travado; o SHA-256 prova.
create table public.pacotes_sim (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  fechamento_id uuid not null,
  nome text not null check (nome ~ '^[A-Za-z0-9._-]{1,80}$'),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  resumo jsonb not null check (jsonb_typeof(resumo) = 'array'),
  gerado_em timestamptz not null default now(),
  gerado_por uuid default auth.uid(),
  foreign key (fechamento_id, entidade_id) references public.fechamentos (id, entidade_id)
);
create index pacotes_sim_fechamento_idx on public.pacotes_sim (fechamento_id, gerado_em);
create index pacotes_sim_entidade_idx on public.pacotes_sim (entidade_id);

create trigger auditar after insert or update on public.fechamentos for each row
  execute function app.auditar_sem('recebedor_nome');
create trigger auditar after insert or update on public.pacotes_sim for each row
  execute function app.auditar_sem();

-- ---------------------------------------------------------------------------
-- A trava do mês. Insere com data no mês fechado ou cancela lançamento dele: recusa.
-- O que veio da importação já enviado (ja_no_sim) passa. Argumento: a coluna do mês (referencia ou uma data).
-- ---------------------------------------------------------------------------
create function app.barrar_mes_fechado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_novo jsonb := to_jsonb(new);
  v_ref integer;
begin
  if coalesce((v_novo ->> 'ja_no_sim')::boolean, false) then
    return new;
  end if;
  -- Em UPDATE só importa o cancelamento; o resto (concluir, marcar) segue.
  if tg_op = 'UPDATE' and not (to_jsonb(old) ->> 'cancelado_em' is null and v_novo ->> 'cancelado_em' is not null) then
    return new;
  end if;
  v_ref := case when tg_argv[0] = 'referencia' then (v_novo ->> 'referencia')::integer
                else to_char((v_novo ->> tg_argv[0])::date, 'YYYYMM')::integer end;
  if exists (select 1 from public.fechamentos f
             where f.entidade_id = (v_novo ->> 'entidade_id')::uuid and f.referencia = v_ref and f.situacao <> 'reaberto') then
    raise exception 'O mês %/% está fechado. Reabra o fechamento (se ainda não foi entregue) ou peça requerimento ao TCE.',
      lpad((v_ref % 100)::text, 2, '0'), (v_ref / 100) using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger mes_fechado before insert on public.abastecimentos for each row execute function app.barrar_mes_fechado('referencia');
create trigger mes_fechado_cancela before update of cancelado_em on public.abastecimentos for each row execute function app.barrar_mes_fechado('referencia');
create trigger mes_fechado before insert on public.os_veiculos for each row execute function app.barrar_mes_fechado('referencia');
create trigger mes_fechado_cancela before update of cancelado_em on public.os_veiculos for each row execute function app.barrar_mes_fechado('referencia');
create trigger mes_fechado before insert on public.destinacoes for each row execute function app.barrar_mes_fechado('referencia');
create trigger mes_fechado before insert on public.baixas for each row execute function app.barrar_mes_fechado('data');
create trigger mes_fechado before insert on public.veiculos for each row execute function app.barrar_mes_fechado('data_entrada');
create trigger mes_fechado before insert on public.locacoes for each row execute function app.barrar_mes_fechado('data_contrato');
create trigger mes_fechado before insert on public.cessoes for each row execute function app.barrar_mes_fechado('data_termo');

-- ---------------------------------------------------------------------------
-- Escrita. Só as funções abaixo; todas conferem papel e entidade no servidor.
-- ---------------------------------------------------------------------------
create function public.fechar_mes(p_mes integer, p_resumo jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_mes is null or p_mes not between 202001 and 210012 or p_mes % 100 not between 1 and 12 then
    raise exception 'Informe o mês como AAAAMM.' using errcode = 'P0001';
  end if;
  if p_mes >= to_char(now() at time zone 'America/Fortaleza', 'YYYYMM')::integer then
    raise exception 'O mês ainda não terminou. Feche depois do último dia.' using errcode = 'P0001';
  end if;
  if p_resumo is null or jsonb_typeof(p_resumo) <> 'array' or jsonb_array_length(p_resumo) > 7 then
    raise exception 'Resumo do mês inválido.' using errcode = 'P0001';
  end if;
  begin
    insert into public.fechamentos (entidade_id, referencia, resumo) values (v_entidade, p_mes, p_resumo)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Este mês já está fechado.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- Lê e trava o fechamento ativo do mês para mexer nele.
create function app.fechamento_para_alterar(p_mes integer) returns public.fechamentos
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_f public.fechamentos;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_f from public.fechamentos
  where entidade_id = v_entidade and referencia = p_mes and situacao <> 'reaberto' for update;
  if v_f.id is null then
    raise exception 'Este mês não está fechado.' using errcode = 'P0001';
  end if;
  return v_f;
end
$$;

create function public.reabrir_mes(p_mes integer, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_f public.fechamentos := app.fechamento_para_alterar(p_mes);
begin
  if v_f.situacao = 'entregue' then
    raise exception 'Este mês já foi entregue à contabilidade. A correção é por requerimento ao TCE.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.fechamentos
  set situacao = 'reaberto', reaberto_em = now(), reaberto_por = auth.uid(), motivo_reabertura = trim(p_motivo)
  where id = v_f.id;
end
$$;

create function public.registrar_entrega(p_mes integer, p_recebedor text, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_f public.fechamentos := app.fechamento_para_alterar(p_mes);
begin
  if v_f.situacao = 'entregue' then
    raise exception 'A entrega deste mês já foi registrada.' using errcode = 'P0001';
  end if;
  if p_recebedor is null or length(trim(p_recebedor)) not between 2 and 60 then
    raise exception 'Digite o nome de quem recebeu (2 a 60 letras).' using errcode = 'P0001';
  end if;
  if p_data is null or p_data > (now() at time zone 'America/Fortaleza')::date
     or p_data < (v_f.fechado_em at time zone 'America/Fortaleza')::date then
    raise exception 'A data da entrega não pode ser antes do fechamento nem depois de hoje.' using errcode = 'P0001';
  end if;
  update public.fechamentos
  set situacao = 'entregue', recebedor_nome = trim(p_recebedor), entrega_data = p_data, entregue_em = now(), entregue_por = auth.uid()
  where id = v_f.id;
end
$$;

create function public.registrar_pacote(p_mes integer, p_nome text, p_sha256 text, p_resumo jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_f public.fechamentos := app.fechamento_para_alterar(p_mes);
  v_id uuid;
begin
  insert into public.pacotes_sim (entidade_id, fechamento_id, nome, sha256, resumo)
  values (v_f.entidade_id, v_f.id, p_nome, p_sha256, p_resumo)
  returning id into v_id;
  return v_id;
exception when check_violation then
  raise exception 'Dados do pacote inválidos.' using errcode = 'P0001';
end
$$;

revoke execute on function
  public.fechar_mes(integer, jsonb), public.reabrir_mes(integer, text),
  public.registrar_entrega(integer, text, date), public.registrar_pacote(integer, text, text, jsonb) from public, anon;
grant execute on function
  public.fechar_mes(integer, jsonb), public.reabrir_mes(integer, text),
  public.registrar_entrega(integer, text, date), public.registrar_pacote(integer, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS e GRANT. Sem INSERT, UPDATE nem DELETE: tudo pelas funções.
-- ---------------------------------------------------------------------------
alter table public.fechamentos enable row level security;
alter table public.pacotes_sim enable row level security;
grant select on public.fechamentos, public.pacotes_sim to authenticated;
create policy fechamentos_le on public.fechamentos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral', 'controle_interno')));
create policy pacotes_sim_le on public.pacotes_sim for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral', 'controle_interno')));

-- O gestor geral lê a trilha do fechamento, para o histórico.
alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos', 'fechamentos', 'pacotes_sim']));

-- Anexos e documentos do fechamento: o relatório de conferência e o recibo da contabilidade.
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
    when 'fechamento' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.fechamentos f
                  where f.id = p_dono_id and f.entidade_id = app.entidade_atual() and f.situacao <> 'reaberto')
  end, false)
$$;

