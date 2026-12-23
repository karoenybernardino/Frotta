-- Abastecimento na estrada: fora do QR o motorista registra o que pagou (posto credenciado,
-- cartão combustível ou suprimento de fundos) e o gestor confere antes de virar abastecimento.
create table public.abastecimentos_estrada (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  condutor_id uuid not null,
  data date not null,
  hora time not null,
  odometro integer not null check (odometro between 0 and 999999),
  combustivel text not null check (combustivel ~ '^[GEDNL]$'),
  quantidade numeric(10, 3) not null check (quantidade > 0),
  preco_unitario numeric(10, 2) not null check (preco_unitario > 0),
  valor_total numeric(12, 2) not null check (valor_total > 0),
  tipo_pagamento text not null check (tipo_pagamento in ('1', '2', '4')), -- SIM: fatura, cartão, suprimento
  posto_nome text not null check (length(trim(posto_nome)) between 2 and 60),
  situacao text not null default 'pendente' check (situacao in ('pendente', 'lancado', 'recusado')),
  motivo_recusa text check (length(trim(motivo_recusa)) between 10 and 300),
  abastecimento_id uuid,
  decidido_em timestamptz,
  decidido_por uuid,
  criado_em timestamptz not null default now(),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id)
);
create index estrada_entidade_idx on public.abastecimentos_estrada (entidade_id, situacao, criado_em);
create trigger auditar after insert or update on public.abastecimentos_estrada for each row execute function app.auditar_sem();

alter table public.abastecimentos_estrada enable row level security;
revoke all on public.abastecimentos_estrada from anon, authenticated;
grant select on public.abastecimentos_estrada to authenticated;
create policy estrada_le on public.abastecimentos_estrada for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('gestor_geral', 'controle_interno')) or condutor_id = (select app.meu_condutor())));

-- Veículos que estão (ou estiveram nos últimos 2 dias) com o motorista.
create function public.veiculos_para_estrada() returns table (id uuid, veiculo text)
language sql stable security definer set search_path = '' as $$
  select distinct v.veiculo_id, app.resumo_do_veiculo(v.veiculo_id) from public.viagens v
  where v.entidade_id = app.entidade_atual() and v.condutor_id = app.meu_condutor()
    and (v.retorno_em is null or v.retorno_em >= now() - interval '2 days')
$$;

create function public.registrar_estrada(p_veiculo uuid, p_data date, p_hora time, p_odometro integer, p_combustivel text,
  p_quantidade numeric, p_preco numeric, p_total numeric, p_pagamento text, p_posto text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_condutor uuid := app.meu_condutor(); v_id uuid;
begin
  if v_entidade is null or v_condutor is null or not coalesce(app.tem_papel('motorista'), false)
     or not coalesce(app.modulo_ativo('combustivel'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if not exists (select 1 from public.veiculos_para_estrada() v where v.id = p_veiculo) then
    raise exception 'Este veículo não está com você.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data > app.hoje() or p_data < app.hoje() - 3 then
    raise exception 'Registre em até 3 dias. Depois disso, entregue o comprovante ao gestor.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.abastecimentos_estrada e where e.veiculo_id = p_veiculo and e.data = p_data
             and e.odometro = p_odometro and e.situacao <> 'recusado') then
    raise exception 'Este abastecimento já foi enviado.' using errcode = 'P0001';
  end if;
  insert into public.abastecimentos_estrada (entidade_id, veiculo_id, condutor_id, data, hora, odometro, combustivel,
    quantidade, preco_unitario, valor_total, tipo_pagamento, posto_nome)
  values (v_entidade, p_veiculo, v_condutor, p_data, p_hora, p_odometro, p_combustivel, p_quantidade, p_preco, p_total,
    p_pagamento, trim(p_posto))
  returning id into v_id;
  return v_id;
end
$$;

create function public.minhas_estradas() returns table (id uuid, veiculo text, data date, quantidade numeric,
  valor_total numeric, posto_nome text, situacao text, motivo_recusa text)
language sql stable security definer set search_path = '' as $$
  select e.id, app.resumo_do_veiculo(e.veiculo_id), e.data, e.quantidade, e.valor_total, e.posto_nome, e.situacao, e.motivo_recusa
  from public.abastecimentos_estrada e
  where e.entidade_id = app.entidade_atual() and e.condutor_id = app.meu_condutor()
  order by e.criado_em desc limit 20
$$;

-- O gestor confere o comprovante e lança: valem as mesmas travas do lançamento à mão.
create function public.lancar_estrada(p_id uuid, p_fornecedor uuid, p_empenho text, p_alertas text[]) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_e public.abastecimentos_estrada; v_c public.condutores; v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_e from public.abastecimentos_estrada where id = p_id and entidade_id = v_entidade for update;
  if v_e.id is null then raise exception 'sem permissão' using errcode = '42501'; end if;
  if v_e.situacao <> 'pendente' then raise exception 'Este registro já foi conferido.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.anexos a where a.entidade_id = v_entidade and a.dono_tipo = 'abastecimento_estrada'
                 and a.dono_id = p_id and a.removido_em is null) then
    raise exception 'Falta o comprovante. Peça a foto ao motorista.' using errcode = 'P0001';
  end if;
  -- Posto credenciado para faturar segue a regra da requisição prévia; cartão e suprimento não têm como.
  if v_e.tipo_pagamento = '1' and exists (select 1 from public.entidade_regras r where r.entidade_id = v_entidade and r.exigir_autorizacao) then
    raise exception 'Esta entidade só fatura no posto com requisição prévia. Emita a requisição e lance por Abastecimentos.'
      using errcode = 'P0001';
  end if;
  select * into v_c from public.condutores where id = v_e.condutor_id;
  v_id := app.gravar_abastecimento(v_e.veiculo_id, v_e.data, v_e.hora, v_e.odometro, v_e.combustivel, '1', v_e.quantidade,
    v_e.preco_unitario, v_e.valor_total, v_e.tipo_pagamento, p_fornecedor, v_c.cpf, v_c.nome, p_empenho, p_alertas, 'manual');
  update public.abastecimentos_estrada set situacao = 'lancado', abastecimento_id = v_id, decidido_em = now(),
    decidido_por = auth.uid() where id = p_id;
  return v_id;
end
$$;

create function public.recusar_estrada(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if app.entidade_atual() is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.abastecimentos_estrada set situacao = 'recusado', motivo_recusa = trim(p_motivo), decidido_em = now(),
    decidido_por = auth.uid()
  where id = p_id and entidade_id = app.entidade_atual() and situacao = 'pendente';
  if not found then raise exception 'Este registro já foi conferido.' using errcode = 'P0001'; end if;
end
$$;

-- Comprovantes: da estrada, da nota do posto e do licenciamento/seguro.
create function app.anexo_ve_abastecimento_estrada(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.abastecimentos_estrada e where e.id = p_id and e.entidade_id = app.entidade_atual()
    and (app.tem_papel('gestor_geral', 'controle_interno') or e.condutor_id = app.meu_condutor()))
$$;
create function app.anexo_pode_abastecimento_estrada(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.abastecimentos_estrada e where e.id = p_id and e.entidade_id = app.entidade_atual()
    and e.situacao = 'pendente' and (app.tem_papel('gestor_geral') or e.condutor_id = app.meu_condutor()))
$$;
create function app.anexo_ve_nota_posto(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.notas_posto n where n.id = p_id and n.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato'), false)
$$;
create function app.anexo_pode_nota_posto(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.notas_posto n where n.id = p_id and n.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('gestor_geral', 'fiscal_contrato'), false)
$$;
create function app.anexo_ve_vencimento(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vencimentos v where v.id = p_id and v.entidade_id = app.entidade_atual()
    and (app.tem_papel('administrador', 'gestor_geral', 'controle_interno') or app.pode_mexer_veiculo(v.veiculo_id)))
$$;
create function app.anexo_pode_vencimento(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vencimentos v where v.id = p_id and v.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('gestor_geral'), false)
$$;

-- Quem guarda arquivo: além de antes, o fiscal (nota) e o motorista com registro pendente.
create or replace function app.pode_enviar_arquivo() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.tem_papel('administrador', 'gestor_geral', 'fiscal_contrato')
    or exists (select 1 from public.abastecimentos_estrada e
               where e.entidade_id = app.entidade_atual() and e.condutor_id = app.meu_condutor() and e.situacao = 'pendente')
$$;

revoke execute on function public.veiculos_para_estrada(), public.minhas_estradas(),
  public.registrar_estrada(uuid, date, time, integer, text, numeric, numeric, numeric, text, text),
  public.lancar_estrada(uuid, uuid, text, text[]), public.recusar_estrada(uuid, text)
  from public, anon, authenticated;
grant execute on function public.veiculos_para_estrada(), public.minhas_estradas(),
  public.registrar_estrada(uuid, date, time, integer, text, numeric, numeric, numeric, text, text),
  public.lancar_estrada(uuid, uuid, text, text[]), public.recusar_estrada(uuid, text)
  to authenticated;

-- Trilha: a lista é a união de todas as partes.
alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos', 'fechamentos', 'pacotes_sim', 'correcoes_sim',
           'alertas_tratados',
           'condutores', 'transferencias', 'solicitacoes', 'agendamentos', 'viagens',
           'pedidos', 'pedido_movimentos', 'assinaturas',
           'chamados', 'chamado_mensagens', 'comunicado_leituras',
           -- 8b
           'acessos_fornecedor', 'entidade_regras', 'requisicoes', 'cotas', 'notas_posto', 'pedidos_servico', 'cotacoes_servico',
           -- 8d
           'planos_preventivos', 'pneus', 'substituicoes', 'tanques', 'movimentos_tanque',
           -- 8c
           'ocorrencias',
           -- 8h
           'presencas_posto', 'portal_decisoes', 'decisoes_destino'
           -- 9b
           ,'multas', 'vencimentos', 'sinistros', 'sinistro_orcamentos', 'despesas', 'pecas', 'movimentos_peca', 'processos_baixa',
           -- 10b
           'rotas_escolares', 'alunos_rota',
           -- 10c
           'viagens_tfd', 'tfd_pacientes',
           -- jurídico B
           'anos_letivos', 'confirmacoes_escolar',
           -- jurídico C
           'encarregados',
           -- jurídico D
           'entidade_publico', 'revisoes_score', 'recursos_lai',
           'abastecimentos_estrada']));
