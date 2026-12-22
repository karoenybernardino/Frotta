-- Correções da revisão jurídica, parte B: pacientes e alunos (LGPD, arts. 11, 14, 15 e 16).
-- Compatível com o app anterior: coluna com valor padrão, parâmetro novo com padrão. O app antigo continua enviando nomes.

-- 1. Pedido de veículo para paciente ou acompanhante: sem nomes, só a quantidade.
alter table public.solicitacoes add column paciente boolean not null default false;
alter table public.solicitacoes alter column nomes drop not null;
alter table public.solicitacoes add constraint solicitacoes_nomes_paciente check ((nomes is null) = paciente);

drop function public.enviar_solicitacao(uuid, text, date, time, date, time, text, text, integer, text, boolean, integer, text, text, text, text, boolean, boolean);
create function public.enviar_solicitacao(
  p_unidade uuid, p_finalidade text, p_data date, p_saida time, p_data_volta date, p_volta time, p_origem text,
  p_percurso text, p_km integer, p_justificativa text, p_fora boolean, p_passageiros integer, p_nomes text,
  p_tipo text, p_responsavel text, p_carga text, p_motorista boolean, p_acessibilidade boolean,
  p_paciente boolean default false
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_especial text[] := '{}';
  v_id uuid;
begin
  if v_entidade is null or p_unidade is null or p_unidade not in (select app.unidades_permitidas()) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_data is null or p_data < app.hoje() then
    raise exception 'A data de saída não pode ser de ontem ou antes.' using errcode = 'P0001';
  end if;
  if p_data_volta is null or p_saida is null or p_volta is null
     or app.instante(p_data_volta, p_volta) <= app.instante(p_data, p_saida) then
    raise exception 'A volta precisa ser depois da saída.' using errcode = 'P0001';
  end if;
  -- Autorização especial (T32): fora do município, fim de semana ou fora do expediente.
  if coalesce(p_fora, false) then v_especial := v_especial || 'fora_municipio'::text; end if;
  if extract(dow from p_data) in (0, 6) then v_especial := v_especial || 'fim_de_semana'::text; end if;
  if p_saida < time '07:00' or p_volta > time '17:30' then v_especial := v_especial || 'fora_expediente'::text; end if;

  if coalesce(p_paciente, false) and coalesce(trim(p_nomes), '') <> '' then
    raise exception 'Viagem de paciente não leva nomes. Informe só a quantidade de pessoas.' using errcode = 'P0001';
  end if;

  perform app.travar_numero(v_entidade, 'solicitacao');
  begin
    insert into public.solicitacoes (entidade_id, numero, unidade_id, finalidade, saida_em, volta_em, origem, percurso, km_estimado,
      justificativa, fora_municipio, passageiros, nomes, tipo_veiculo, responsavel_destino, carga, precisa_motorista,
      acessibilidade, especial, situacao, paciente)
    values (v_entidade,
      coalesce((select max(s.numero) from public.solicitacoes s where s.entidade_id = v_entidade), 0) + 1,
      p_unidade, trim(p_finalidade), app.instante(p_data, p_saida), app.instante(p_data_volta, p_volta), trim(p_origem),
      trim(p_percurso), p_km, trim(p_justificativa), coalesce(p_fora, false), p_passageiros, nullif(trim(p_nomes), ''), p_tipo,
      trim(p_responsavel), trim(coalesce(p_carga, '')), coalesce(p_motorista, true), coalesce(p_acessibilidade, false),
      v_especial, case when cardinality(v_especial) > 0 then 'em_autorizacao' else 'aguardando' end,
      coalesce(p_paciente, false))
    returning id into v_id;
  exception when check_violation or foreign_key_violation or not_null_violation then
    raise exception 'Confira os dados do pedido: algum campo está fora do formato.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;
revoke execute on function public.enviar_solicitacao(uuid, text, date, time, date, time, text, text, integer, text, boolean, integer, text, text, text, text, boolean, boolean, boolean) from public, anon;
grant execute on function public.enviar_solicitacao(uuid, text, date, time, date, time, text, text, integer, text, boolean, integer, text, text, text, text, boolean, boolean, boolean) to authenticated;

-- 2. Alunos: a entidade define o fim do ano letivo; depois dele os nomes são apagados.
create table public.anos_letivos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null unique references public.entidades (id),
  fim date not null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
alter table public.anos_letivos enable row level security;
grant select on public.anos_letivos to authenticated;
create policy anos_letivos_le on public.anos_letivos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral', 'controle_interno', 'responsavel_transporte')));
create trigger auditar after insert or update on public.anos_letivos for each row execute function app.auditar_sem();

create function public.definir_fim_ano_letivo(p_fim date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('escolar_pacientes'), false) or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_fim is null or p_fim < app.hoje() or p_fim > app.hoje() + 450 then
    raise exception 'Informe uma data de hoje em diante, dentro do próximo ano letivo.' using errcode = 'P0001';
  end if;
  insert into public.anos_letivos (entidade_id, fim) values (v_entidade, p_fim)
  on conflict (entidade_id) do update set fim = excluded.fim, criado_por = auth.uid(), criado_em = now();
end
$$;
revoke execute on function public.definir_fim_ano_letivo(date) from public, anon;
grant execute on function public.definir_fim_ano_letivo(date) to authenticated;

-- 3. Execuções da limpeza, só com quantidade (sem nome nem código). Só a equipe FROTTA lê.
create table public.limpezas_dados (
  id bigint generated always as identity primary key,
  executada_em timestamptz not null default now(),
  tipo text not null check (tipo in ('alunos', 'pacientes')),
  apagadas integer not null default 0 check (apagadas >= 0),
  ok boolean not null,
  codigo_erro text
);
alter table public.limpezas_dados enable row level security;
grant select on public.limpezas_dados to authenticated;
create policy limpezas_dados_equipe on public.limpezas_dados for select to authenticated using ((select app.eh_equipe()));

create function public.descartar_dados_sensiveis() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_n integer;
begin
  -- Alunos: ano letivo encerrado. Sem data definida, nada é apagado.
  begin
    delete from public.alunos_rota a using public.anos_letivos l
    where a.entidade_id = l.entidade_id and l.fim < app.hoje() and (a.criado_em at time zone 'America/Fortaleza')::date <= l.fim;
    get diagnostics v_n = row_count;
    insert into public.limpezas_dados (tipo, apagadas, ok) values ('alunos', v_n, true);
  exception when others then
    insert into public.limpezas_dados (tipo, ok, codigo_erro) values ('alunos', false, sqlstate);
  end;
  -- Códigos de paciente: mês da viagem já entregue. A viagem e as quantidades ficam.
  begin
    delete from public.tfd_pacientes p using public.viagens_tfd v, public.fechamentos f
    where v.id = p.viagem_id and f.entidade_id = v.entidade_id and f.situacao = 'entregue'
      and f.referencia = extract(year from v.data)::integer * 100 + extract(month from v.data)::integer;
    get diagnostics v_n = row_count;
    insert into public.limpezas_dados (tipo, apagadas, ok) values ('pacientes', v_n, true);
  exception when others then
    insert into public.limpezas_dados (tipo, ok, codigo_erro) values ('pacientes', false, sqlstate);
  end;
end
$$;
revoke execute on function public.descartar_dados_sensiveis() from public, anon, authenticated;
grant execute on function public.descartar_dados_sensiveis() to service_role;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('descartar-dados-sensiveis', '30 3 * * *', 'select public.descartar_dados_sensiveis()');
exception when others then
  raise warning 'pg_cron indisponível (%): limpeza de alunos e pacientes não agendada', sqlstate;
end
$$;

-- 4. O módulo Escolar e pacientes só liga com as quatro confirmações registradas pela equipe FROTTA.
create table public.confirmacoes_escolar (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  base_legal boolean not null check (base_legal),
  aviso_publicado boolean not null check (aviso_publicado),
  ripd_assinado boolean not null check (ripd_assinado),
  encarregado_indicado boolean not null check (encarregado_indicado),
  confirmado_por uuid not null default auth.uid(),
  confirmado_em timestamptz not null default now()
);
create index confirmacoes_escolar_idx on public.confirmacoes_escolar (entidade_id);
alter table public.confirmacoes_escolar enable row level security;
grant select, insert (entidade_id, base_legal, aviso_publicado, ripd_assinado, encarregado_indicado) on public.confirmacoes_escolar to authenticated;
grant select, insert on public.confirmacoes_escolar to service_role;
create policy confirmacoes_le on public.confirmacoes_escolar for select to authenticated
  using ((entidade_id = (select app.entidade_atual()) and (select app.tem_papel('administrador', 'controle_interno'))) or (select app.eh_equipe()));
create policy confirmacoes_inclui on public.confirmacoes_escolar for insert to authenticated
  with check ((select app.eh_equipe('administrador', 'implantacao')));
create trigger auditar after insert on public.confirmacoes_escolar for each row execute function app.auditar_sem();

create function app.exigir_confirmacao_escolar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.modulo = 'escolar_pacientes' and new.ativo
     and not exists (select 1 from public.confirmacoes_escolar c where c.entidade_id = new.entidade_id) then
    raise exception 'Para ligar Escolar e pacientes, registre antes as quatro confirmações: base legal, aviso, relatório de impacto e encarregado.'
      using errcode = 'P0001';
  end if;
  return new;
end
$$;
create trigger exigir_confirmacao before insert or update on public.entidade_modulos
  for each row execute function app.exigir_confirmacao_escolar();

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
           'anos_letivos', 'confirmacoes_escolar']));
