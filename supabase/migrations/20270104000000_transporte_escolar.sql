-- Etapa 10b: transporte escolar (T70 a T72).
-- Plano: docs/fases/etapa-10b-escolar.md. Prova: supabase/tests/escolar.test.sql.
-- Dados de crianças: sem revisão jurídica, não usar com alunos reais.
-- Compatível com o app anterior: só acrescenta coluna, tabelas e funções.

alter table public.veiculos add column lugares integer check (lugares between 1 and 100);
grant insert (lugares), update (lugares) on public.veiculos to authenticated;

create table public.rotas_escolares (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  unidade_id uuid not null,
  nome text not null check (length(trim(nome)) between 3 and 40),
  escola text not null check (length(trim(escola)) between 3 and 80),
  turno text not null check (turno in ('manha', 'tarde', 'noite')),
  veiculo_id uuid not null,
  condutor_id uuid not null,
  km_dia integer not null check (km_dia between 1 and 999),
  fonte text not null check (fonte in ('proprio', 'fundeb', 'pnate')),
  paradas text[] not null check (cardinality(paradas) between 2 and 40),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (entidade_id, nome),
  unique (id, entidade_id),
  foreign key (unidade_id, entidade_id) references public.unidades (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id)
);

create table public.alunos_rota (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  rota_id uuid not null,
  nome text not null check (length(trim(nome)) between 3 and 60),
  serie text not null check (length(serie) between 2 and 20),
  parada text not null check (length(trim(parada)) between 2 and 60),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  foreign key (rota_id, entidade_id) references public.rotas_escolares (id, entidade_id)
);
create index alunos_rota_idx on public.alunos_rota (rota_id);

-- Módulo ligado e quem cuida da unidade: gestor geral ou responsável de transporte dela.
create function app.cuida_do_escolar(p_unidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.modulo_ativo('escolar_pacientes'), false) and coalesce(app.decide_na_unidade(p_unidade), false)
$$;

create function public.salvar_rota_escolar(
  p_id uuid, p_unidade uuid, p_nome text, p_escola text, p_turno text, p_veiculo uuid, p_condutor uuid,
  p_km_dia integer, p_fonte text, p_paradas text[], p_ativa boolean
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_paradas text[] := array(select trim(x) from unnest(p_paradas) with ordinality u(x, n) where trim(x) <> '' order by n);
  v_lugares integer;
  v_alunos integer;
  v_id uuid;
begin
  if v_entidade is null or not app.cuida_do_escolar(p_unidade)
     or (p_id is not null and not exists (select 1 from public.rotas_escolares r
           where r.id = p_id and r.entidade_id = v_entidade and app.cuida_do_escolar(r.unidade_id))) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if cardinality(v_paradas) < 2 then
    raise exception 'Informe pelo menos duas paradas, uma por linha.' using errcode = 'P0001';
  end if;
  select v.lugares into v_lugares from public.veiculos v where v.id = p_veiculo and v.entidade_id = v_entidade
    and not exists (select 1 from public.veiculos_situacao s where s.id = v.id and s.situacao in ('5', '6', '7'))
  for update;
  if not found then
    raise exception 'Escolha um veículo da frota.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.condutores c where c.id = p_condutor and c.entidade_id = v_entidade
                  and c.ativo and 'escolar' = any (c.cursos) and c.cnh_validade >= app.hoje()) then
    raise exception 'O condutor precisa do curso de transporte escolar e da CNH em dia.' using errcode = 'P0001';
  end if;
  select count(*) into v_alunos from public.alunos_rota a where a.rota_id = p_id;
  if v_alunos > 0 and (v_lugares is null or v_alunos > v_lugares) then
    raise exception 'O veículo não tem lugares para os alunos da rota.' using errcode = 'P0001';
  end if;
  begin
    if p_id is null then
      insert into public.rotas_escolares (entidade_id, unidade_id, nome, escola, turno, veiculo_id, condutor_id, km_dia, fonte, paradas)
      values (v_entidade, p_unidade, trim(p_nome), trim(p_escola), p_turno, p_veiculo, p_condutor, p_km_dia, p_fonte, v_paradas)
      returning id into v_id;
    else
      update public.rotas_escolares set unidade_id = p_unidade, nome = trim(p_nome), escola = trim(p_escola), turno = p_turno,
        veiculo_id = p_veiculo, condutor_id = p_condutor, km_dia = p_km_dia, fonte = p_fonte, paradas = v_paradas,
        ativa = coalesce(p_ativa, true)
      where id = p_id returning id into v_id;
    end if;
  exception when unique_violation then
    raise exception 'Já existe uma rota com este nome.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

create function public.incluir_aluno(p_rota uuid, p_nome text, p_serie text, p_parada text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rota public.rotas_escolares;
  v_lugares integer;
  v_id uuid;
begin
  -- Trava a rota: duas inclusões ao mesmo tempo não passam da lotação.
  select * into v_rota from public.rotas_escolares r where r.id = p_rota and r.entidade_id = app.entidade_atual() for update;
  if not found or not app.cuida_do_escolar(v_rota.unidade_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if array_length(regexp_split_to_array(trim(p_nome), '\s+'), 1) < 2 then
    raise exception 'Escreva nome e sobrenome.' using errcode = 'P0001';
  end if;
  if not (trim(p_parada) = any (v_rota.paradas)) then
    raise exception 'Escolha uma parada da rota.' using errcode = 'P0001';
  end if;
  select v.lugares into v_lugares from public.veiculos v where v.id = v_rota.veiculo_id;
  if v_lugares is null then
    raise exception 'Informe os lugares no cadastro do veículo antes de incluir alunos.' using errcode = 'P0001';
  end if;
  -- Todas as rotas do mesmo veículo e turno dividem os mesmos lugares.
  if (select count(*) from public.alunos_rota a join public.rotas_escolares r on r.id = a.rota_id
        where r.veiculo_id = v_rota.veiculo_id and r.turno = v_rota.turno and r.ativa) >= v_lugares then
    raise exception 'O veículo está lotado.' using errcode = 'P0001';
  end if;
  insert into public.alunos_rota (entidade_id, rota_id, nome, serie, parada)
  values (v_rota.entidade_id, p_rota, trim(p_nome), trim(p_serie), trim(p_parada)) returning id into v_id;
  return v_id;
end
$$;

-- Apaga de verdade: não se guarda dado de criança que saiu. A trilha registra o ato sem nome.
create function public.retirar_aluno(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.alunos_rota a using public.rotas_escolares r
  where a.id = p_id and r.id = a.rota_id and r.entidade_id = app.entidade_atual() and app.cuida_do_escolar(r.unidade_id);
  if not found then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_tabela, alvo_id)
  values (app.entidade_atual(), auth.uid(), 'alunos_rota.delete', 'alunos_rota', p_id::text);
end
$$;

-- T72: custo do mês por rota, sem nome de aluno.
create function public.custos_rotas(p_de date, p_ate date)
returns table (rota_id uuid, rota text, escola text, fonte text, alunos integer, km numeric, custo numeric)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_tudo boolean := coalesce(app.tem_papel('gestor_geral', 'controle_interno'), false);
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('escolar_pacientes'), false)
     or not (v_tudo or coalesce(app.tem_papel('responsavel_transporte'), false)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_de is null or p_ate is null or p_ate < p_de or p_ate - p_de > 1100 then
    raise exception 'Período inválido.' using errcode = 'P0001';
  end if;
  return query
  with rotas as (
    select r.*, r.km_dia::numeric / sum(r.km_dia) over (partition by r.veiculo_id) as parte
    from public.rotas_escolares r where r.entidade_id = v_entidade and r.ativa
  )
  select r.id, r.nome, r.escola, r.fonte,
    (select count(*)::integer from public.alunos_rota a where a.rota_id = r.id),
    round(coalesce(c.km, 0) * r.parte, 0),
    round(coalesce(c.combustivel + c.manutencao + c.locacao, 0) * r.parte, 2)
  from rotas r
  left join app.custos(v_entidade, p_de, p_ate) c on c.veiculo_id = r.veiculo_id
  where v_tudo or app.decide_na_unidade(r.unidade_id)
  order by r.nome;
end
$$;

revoke execute on function app.cuida_do_escolar(uuid) from public, anon;
grant execute on function app.cuida_do_escolar(uuid) to authenticated;
revoke execute on function public.salvar_rota_escolar(uuid, uuid, text, text, text, uuid, uuid, integer, text, text[], boolean),
  public.incluir_aluno(uuid, text, text, text), public.retirar_aluno(uuid), public.custos_rotas(date, date) from public, anon;
grant execute on function public.salvar_rota_escolar(uuid, uuid, text, text, text, uuid, uuid, integer, text, text[], boolean),
  public.incluir_aluno(uuid, text, text, text), public.retirar_aluno(uuid), public.custos_rotas(date, date) to authenticated;

alter table public.rotas_escolares enable row level security;
alter table public.alunos_rota enable row level security;
grant select on public.rotas_escolares, public.alunos_rota to authenticated;

create policy rotas_le on public.rotas_escolares for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.modulo_ativo('escolar_pacientes'))
         and ((select app.tem_papel('gestor_geral', 'controle_interno')) or app.decide_na_unidade(unidade_id)));
-- Controle interno não lê nome de criança.
create policy alunos_le on public.alunos_rota for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and exists (select 1 from public.rotas_escolares r where r.id = rota_id and app.cuida_do_escolar(r.unidade_id)));

create trigger auditar after insert or update on public.rotas_escolares for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.alunos_rota for each row execute function app.auditar_sem('nome', 'parada');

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
           'rotas_escolares', 'alunos_rota']));
