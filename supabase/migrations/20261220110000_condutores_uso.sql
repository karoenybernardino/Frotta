-- Etapa 8a: condutores, termo de transferência, solicitação, reserva, garagem e mapa diário.
-- Plano: docs/fases/etapa-8a-condutores-e-uso.md. Prova: supabase/tests/condutores_uso.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta tabelas e funções; as funções de anexo
-- ganham um gancho para donos novos e continuam respondendo igual para os antigos.

-- ---------------------------------------------------------------------------
-- Apoio
-- ---------------------------------------------------------------------------
create function app.hoje() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'America/Fortaleza')::date $$;

-- Data e hora digitadas no fuso de Fortaleza viram instante.
create function app.instante(p_data date, p_hora time) returns timestamptz
language sql immutable set search_path = '' as $$ select (p_data + p_hora) at time zone 'America/Fortaleza' $$;

-- Quem decide pedidos da secretaria: o gestor geral ou o responsável do transporte dela.
create function app.decide_na_unidade(p_unidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.tem_papel('gestor_geral'), false) or exists (
    select 1 from public.vinculos v
    where v.usuario_id = auth.uid() and v.ativo and v.papel = 'responsavel_transporte'
      and v.unidade_id = p_unidade and v.entidade_id = app.entidade_atual())
$$;
grant execute on function app.hoje(), app.instante(date, time), app.decide_na_unidade(uuid) to authenticated;

-- Número sequencial por entidade, sem corrida: trava por entidade e tipo.
create function app.travar_numero(p_entidade uuid, p_tipo text) returns void
language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(p_entidade::text || p_tipo, 0))
$$;

-- ---------------------------------------------------------------------------
-- Condutores
-- ---------------------------------------------------------------------------
create table public.condutores (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  unidade_id uuid not null,
  usuario_id uuid, -- login do motorista (app da 8c e segregação da garagem)
  nome text not null check (length(trim(nome)) between 3 and 60),
  matricula text not null check (matricula ~ '^[0-9]{3,10}$'),
  vinculo text not null check (vinculo in ('efetivo', 'comissionado', 'terceirizado')),
  cpf text not null check (app.cpf_valido(cpf)),
  rg text not null check (length(trim(rg)) between 3 and 15),
  cnh_numero text not null check (cnh_numero ~ '^[0-9]{11}$'),
  cnh_categoria text not null check (cnh_categoria in ('A', 'B', 'AB', 'C', 'D', 'E')),
  primeira_habilitacao date not null,
  cnh_validade date not null,
  cursos text[] not null default '{}' check (cursos <@ array['escolar', 'ambulancia', 'coletivo']),
  termo_assinado_em timestamptz,
  ativo boolean not null default true,
  -- O que a lista mostra: o meio do CPF e o fim da CNH. O resto passa por ver_documentos_condutor.
  cpf_meio text generated always as (substr(cpf, 4, 6)) stored,
  cnh_final text generated always as (right(cnh_numero, 4)) stored,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  unique (entidade_id, cpf),
  unique (entidade_id, matricula),
  check (cnh_validade > primeira_habilitacao),
  foreign key (unidade_id, entidade_id) references public.unidades (id, entidade_id),
  foreign key (usuario_id, entidade_id) references public.usuarios (id, entidade_id)
);
create unique index condutores_usuario on public.condutores (usuario_id) where usuario_id is not null;
create index condutores_entidade_idx on public.condutores (entidade_id, nome);
create index condutores_unidade_idx on public.condutores (unidade_id);

create trigger auditar after insert or update on public.condutores for each row
  execute function app.auditar_sem('nome', 'cpf', 'rg', 'cnh_numero', 'cpf_meio', 'cnh_final');

create function app.pode_ver_condutor(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.condutores c
    where c.id = p_id and c.entidade_id = app.entidade_atual()
      and (app.tem_papel('gestor_geral', 'controle_interno', 'guarda') or app.decide_na_unidade(c.unidade_id)))
$$;
grant execute on function app.pode_ver_condutor(uuid) to authenticated;

create function public.salvar_condutor(
  p_id uuid, p_unidade uuid, p_nome text, p_matricula text, p_vinculo text, p_cpf text, p_rg text,
  p_cnh text, p_categoria text, p_primeira date, p_validade date, p_cursos text[], p_usuario uuid, p_ativo boolean
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_primeira is null or p_primeira > app.hoje() then
    raise exception 'A primeira habilitação não pode ser futura.' using errcode = 'P0001';
  end if;
  if p_validade is null or p_validade <= p_primeira then
    raise exception 'A validade precisa ser depois da primeira habilitação.' using errcode = 'P0001';
  end if;
  if p_cpf is null or not app.cpf_valido(p_cpf) then
    raise exception 'O CPF não é válido. Confira os números.' using errcode = 'P0001';
  end if;
  -- Quem guarda os veículos não pode ser condutor (plano, 5.3).
  if p_usuario is not null and exists (
    select 1 from public.vinculos v where v.usuario_id = p_usuario and v.ativo and v.papel = 'guarda') then
    raise exception 'Este login é de guarda da garagem. Quem guarda os veículos não pode ser condutor.' using errcode = 'P0001';
  end if;
  begin
    if p_id is null then
      insert into public.condutores (entidade_id, unidade_id, usuario_id, nome, matricula, vinculo, cpf, rg, cnh_numero,
        cnh_categoria, primeira_habilitacao, cnh_validade, cursos, ativo)
      values (v_entidade, p_unidade, p_usuario, trim(p_nome), p_matricula, p_vinculo, p_cpf, trim(p_rg), p_cnh,
        p_categoria, p_primeira, p_validade, coalesce(p_cursos, '{}'), coalesce(p_ativo, true))
      returning id into v_id;
    else
      update public.condutores
      set unidade_id = p_unidade, usuario_id = p_usuario, nome = trim(p_nome), matricula = p_matricula, vinculo = p_vinculo,
          cpf = p_cpf, rg = trim(p_rg), cnh_numero = p_cnh, cnh_categoria = p_categoria, primeira_habilitacao = p_primeira,
          cnh_validade = p_validade, cursos = coalesce(p_cursos, '{}'), ativo = coalesce(p_ativo, true)
      where id = p_id and entidade_id = v_entidade
      returning id into v_id;
      if v_id is null then raise exception 'condutor não encontrado' using errcode = '42501'; end if;
    end if;
  exception
    when unique_violation then
      raise exception 'Já existe condutor com este CPF, esta matrícula ou este login.' using errcode = 'P0001';
    when check_violation or foreign_key_violation or not_null_violation then
      raise exception 'Confira os dados do condutor: algum campo está fora do formato.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- CPF, RG e CNH completos, com registro de quem consultou.
create function public.ver_documentos_condutor(p_id uuid) returns table (cpf text, rg text, cnh_numero text)
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not app.pode_ver_condutor(p_id) or app.tem_papel('guarda') and not app.tem_papel('gestor_geral', 'controle_interno') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_tabela, alvo_id)
  values (v_entidade, auth.uid(), 'cpf.consultado', 'condutores', p_id::text);
  return query select c.cpf, c.rg, c.cnh_numero from public.condutores c where c.id = p_id;
end
$$;

-- Termo de responsabilidade assinado em papel: vale com o termo nos anexos. No app (8c) a assinatura é lá.
create function public.registrar_termo_condutor(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if not exists (select 1 from public.anexos a where a.entidade_id = v_entidade and a.dono_tipo = 'condutor'
                 and a.dono_id = p_id and a.categoria = 'termo' and a.removido_em is null) then
    raise exception 'Anexe o termo assinado antes de registrar.' using errcode = 'P0001';
  end if;
  update public.condutores set termo_assinado_em = now() where id = p_id and entidade_id = v_entidade;
end
$$;

-- Nome, categoria e validade para escolher o motorista: qualquer perfil da entidade.
create function public.condutores_disponiveis() returns table (id uuid, nome text, cnh_categoria text, cnh_validade date, unidade_id uuid)
language sql stable security definer set search_path = '' as $$
  select c.id, c.nome, c.cnh_categoria, c.cnh_validade, c.unidade_id from public.condutores c
  where c.entidade_id = app.entidade_atual() and c.ativo
  order by c.nome
$$;

-- ---------------------------------------------------------------------------
-- Termo de transferência entre secretarias (T18)
-- ---------------------------------------------------------------------------
create table public.transferencias (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  ano integer not null check (ano between 2020 and 2100),
  numero integer not null check (numero > 0),
  veiculo_id uuid not null,
  de_unidade_id uuid not null,
  para_unidade_id uuid not null,
  data date not null,
  tipo text not null check (tipo in ('definitiva', 'temporaria')),
  volta_em date,
  ato text not null check (length(trim(ato)) between 3 and 40),
  recebedor_id uuid not null,
  odometro integer not null check (odometro between 0 and 999999),
  combustivel text not null check (combustivel in ('cheio', '3/4', 'meio', '1/4', 'reserva')),
  itens text[] not null default '{}'
    check (itens <@ array['crlv', 'chave_reserva', 'estepe', 'macaco', 'triangulo', 'extintor']),
  avarias text not null check (length(trim(avarias)) between 8 and 300),
  motivo text not null check (length(trim(motivo)) between 10 and 300),
  situacao text not null default 'aguardando' check (situacao in ('aguardando', 'concluida', 'cancelada')),
  recebido_em timestamptz,
  cancelado_em timestamptz,
  cancelado_motivo text check (length(trim(cancelado_motivo)) between 10 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (entidade_id, ano, numero),
  unique (id, entidade_id),
  check (de_unidade_id <> para_unidade_id),
  check ((tipo = 'temporaria') = (volta_em is not null)),
  check (volta_em is null or volta_em > data),
  check ((situacao = 'concluida') = (recebido_em is not null)),
  check ((situacao = 'cancelada') = (cancelado_em is not null and cancelado_motivo is not null)),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (de_unidade_id, entidade_id) references public.unidades (id, entidade_id),
  foreign key (para_unidade_id, entidade_id) references public.unidades (id, entidade_id),
  foreign key (recebedor_id, entidade_id) references public.usuarios (id, entidade_id)
);
create index transferencias_entidade_idx on public.transferencias (entidade_id, data desc);
create index transferencias_veiculo_idx on public.transferencias (veiculo_id);
create index transferencias_recebedor_idx on public.transferencias (recebedor_id);

create trigger auditar after insert or update on public.transferencias for each row execute function app.auditar_sem();

create function app.pode_ver_transferencia(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.transferencias t
    where t.id = p_id and t.entidade_id = app.entidade_atual()
      and (app.tem_papel('gestor_geral', 'controle_interno') or t.recebedor_id = auth.uid()
           or t.de_unidade_id in (select app.unidades_permitidas()) or t.para_unidade_id in (select app.unidades_permitidas())))
$$;
grant execute on function app.pode_ver_transferencia(uuid) to authenticated;

create function public.registrar_transferencia(
  p_veiculo uuid, p_de uuid, p_para uuid, p_data date, p_tipo text, p_volta date, p_ato text, p_recebedor uuid,
  p_odometro integer, p_combustivel text, p_itens text[], p_avarias text, p_motivo text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_ano integer := extract(year from p_data)::integer;
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_data is null or p_data > app.hoje() then
    raise exception 'A data da transferência não pode ser futura.' using errcode = 'P0001';
  end if;
  if p_de = p_para then
    raise exception 'A secretaria nova é a mesma de hoje. Escolha outra.' using errcode = 'P0001';
  end if;
  if p_recebedor = auth.uid() then
    raise exception 'Quem recebe precisa ser outra pessoa: o termo tem dois lados.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.usuarios u where u.id = p_recebedor and u.entidade_id = v_entidade and u.ativo) then
    raise exception 'Escolha quem recebe pela nova secretaria.' using errcode = 'P0001';
  end if;
  perform app.travar_numero(v_entidade, 'transferencia');
  begin
    insert into public.transferencias (entidade_id, ano, numero, veiculo_id, de_unidade_id, para_unidade_id, data, tipo, volta_em,
      ato, recebedor_id, odometro, combustivel, itens, avarias, motivo)
    values (v_entidade, v_ano,
      coalesce((select max(t.numero) from public.transferencias t where t.entidade_id = v_entidade and t.ano = v_ano), 0) + 1,
      p_veiculo, p_de, p_para, p_data, p_tipo, case when p_tipo = 'temporaria' then p_volta end, trim(p_ato), p_recebedor,
      p_odometro, p_combustivel, coalesce(p_itens, '{}'), trim(p_avarias), trim(p_motivo))
    returning id into v_id;
  exception when check_violation or foreign_key_violation or not_null_violation then
    raise exception 'Confira os dados do termo: algum campo está fora do formato.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- O lado que recebe confirma no sistema; aí o termo está concluído.
create function public.confirmar_transferencia(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_t public.transferencias;
begin
  select * into v_t from public.transferencias where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_t.id is null or v_t.recebedor_id <> auth.uid() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_t.situacao <> 'aguardando' then
    raise exception 'Este termo já foi concluído ou cancelado.' using errcode = 'P0001';
  end if;
  update public.transferencias set situacao = 'concluida', recebido_em = now() where id = p_id;
end
$$;

create function public.cancelar_transferencia(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_t public.transferencias;
begin
  if not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_t from public.transferencias where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_t.id is null then raise exception 'termo não encontrado' using errcode = '42501'; end if;
  if v_t.situacao <> 'aguardando' then
    raise exception 'Só se cancela termo que ainda aguarda o recebimento.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.transferencias set situacao = 'cancelada', cancelado_em = now(), cancelado_motivo = trim(p_motivo) where id = p_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Solicitação de veículo (T30, T31, T32)
-- ---------------------------------------------------------------------------
create table public.solicitacoes (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  numero integer not null check (numero > 0),
  unidade_id uuid not null,
  solicitante_id uuid not null default auth.uid(),
  finalidade text not null check (length(trim(finalidade)) between 3 and 60),
  saida_em timestamptz not null,
  volta_em timestamptz not null,
  origem text not null check (length(trim(origem)) between 2 and 60),
  percurso text not null check (length(trim(percurso)) between 8 and 200),
  km_estimado integer not null check (km_estimado between 1 and 99999),
  justificativa text not null check (length(trim(justificativa)) between 20 and 400),
  fora_municipio boolean not null default false,
  passageiros integer not null check (passageiros between 1 and 60),
  nomes text not null check (length(trim(nomes)) between 5 and 600), -- dado pessoal: fora da trilha
  tipo_veiculo text not null check (tipo_veiculo in ('passeio', 'caminhonete', 'van', 'onibus', 'caminhao', 'ambulancia', 'maquina')),
  responsavel_destino text not null check (length(trim(responsavel_destino)) between 3 and 80),
  carga text not null default '' check (length(carga) <= 120),
  precisa_motorista boolean not null default true,
  acessibilidade boolean not null default false,
  especial text[] not null default '{}' check (especial <@ array['fora_municipio', 'fim_de_semana', 'fora_expediente']),
  situacao text not null check (situacao in ('em_autorizacao', 'aguardando', 'aprovada', 'recusada', 'cancelada')),
  autorizada boolean,
  autorizacao_por uuid,
  autorizacao_em timestamptz,
  autorizacao_obs text check (length(trim(autorizacao_obs)) between 15 and 300),
  decidida_por uuid,
  decidida_em timestamptz,
  recusa_motivo text check (length(trim(recusa_motivo)) between 10 and 300),
  cancelado_em timestamptz,
  cancelado_motivo text check (length(trim(cancelado_motivo)) between 10 and 300),
  criado_em timestamptz not null default now(),
  unique (entidade_id, numero),
  unique (id, entidade_id),
  check (volta_em > saida_em),
  check ((autorizada is null) = (autorizacao_em is null)),
  check (situacao <> 'recusada' or recusa_motivo is not null),
  check ((situacao = 'cancelada') = (cancelado_em is not null)),
  foreign key (unidade_id, entidade_id) references public.unidades (id, entidade_id),
  foreign key (solicitante_id, entidade_id) references public.usuarios (id, entidade_id)
);
create index solicitacoes_entidade_idx on public.solicitacoes (entidade_id, saida_em desc);
create index solicitacoes_unidade_idx on public.solicitacoes (unidade_id);
create index solicitacoes_solicitante_idx on public.solicitacoes (solicitante_id);

create trigger auditar after insert or update on public.solicitacoes for each row
  execute function app.auditar_sem('nomes', 'responsavel_destino');

create function app.pode_ver_solicitacao(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.solicitacoes s
    where s.id = p_id and s.entidade_id = app.entidade_atual()
      and (s.solicitante_id = auth.uid() or app.tem_papel('controle_interno') or app.decide_na_unidade(s.unidade_id)))
$$;
grant execute on function app.pode_ver_solicitacao(uuid) to authenticated;

create function public.enviar_solicitacao(
  p_unidade uuid, p_finalidade text, p_data date, p_saida time, p_data_volta date, p_volta time, p_origem text,
  p_percurso text, p_km integer, p_justificativa text, p_fora boolean, p_passageiros integer, p_nomes text,
  p_tipo text, p_responsavel text, p_carga text, p_motorista boolean, p_acessibilidade boolean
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

  perform app.travar_numero(v_entidade, 'solicitacao');
  begin
    insert into public.solicitacoes (entidade_id, numero, unidade_id, finalidade, saida_em, volta_em, origem, percurso, km_estimado,
      justificativa, fora_municipio, passageiros, nomes, tipo_veiculo, responsavel_destino, carga, precisa_motorista,
      acessibilidade, especial, situacao)
    values (v_entidade,
      coalesce((select max(s.numero) from public.solicitacoes s where s.entidade_id = v_entidade), 0) + 1,
      p_unidade, trim(p_finalidade), app.instante(p_data, p_saida), app.instante(p_data_volta, p_volta), trim(p_origem),
      trim(p_percurso), p_km, trim(p_justificativa), coalesce(p_fora, false), p_passageiros, trim(p_nomes), p_tipo,
      trim(p_responsavel), trim(coalesce(p_carga, '')), coalesce(p_motorista, true), coalesce(p_acessibilidade, false),
      v_especial, case when cardinality(v_especial) > 0 then 'em_autorizacao' else 'aguardando' end)
    returning id into v_id;
  exception when check_violation or foreign_key_violation or not_null_violation then
    raise exception 'Confira os dados do pedido: algum campo está fora do formato.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- Lê e trava o pedido para quem decide; ninguém decide o próprio.
create function app.solicitacao_para_decidir(p_id uuid) returns public.solicitacoes
language plpgsql volatile security definer set search_path = '' as $$
declare v_s public.solicitacoes;
begin
  select * into v_s from public.solicitacoes where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_s.id is null or not app.decide_na_unidade(v_s.unidade_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_s.solicitante_id = auth.uid() then
    raise exception 'Ninguém decide o próprio pedido. Outro responsável precisa decidir.' using errcode = 'P0001';
  end if;
  return v_s;
end
$$;

create function public.decidir_autorizacao(p_id uuid, p_autorizar boolean, p_obs text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_s public.solicitacoes := app.solicitacao_para_decidir(p_id);
begin
  if v_s.situacao <> 'em_autorizacao' then
    raise exception 'Este pedido não está esperando autorização especial.' using errcode = 'P0001';
  end if;
  if p_autorizar is null or p_obs is null or length(trim(p_obs)) < 15 then
    raise exception 'Escreva a justificativa (pelo menos 15 letras).' using errcode = 'P0001';
  end if;
  update public.solicitacoes
  set autorizada = p_autorizar, autorizacao_por = auth.uid(), autorizacao_em = now(), autorizacao_obs = trim(p_obs),
      situacao = case when p_autorizar then 'aguardando' else 'recusada' end,
      recusa_motivo = case when p_autorizar then null else trim(p_obs) end,
      decidida_por = case when p_autorizar then null else auth.uid() end,
      decidida_em = case when p_autorizar then null else now() end
  where id = p_id;
end
$$;

create function public.recusar_solicitacao(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_s public.solicitacoes := app.solicitacao_para_decidir(p_id);
begin
  if v_s.situacao not in ('aguardando', 'em_autorizacao') then
    raise exception 'Este pedido já foi decidido ou cancelado.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.solicitacoes
  set situacao = 'recusada', recusa_motivo = trim(p_motivo), decidida_por = auth.uid(), decidida_em = now()
  where id = p_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Reserva e escala (T33, T36)
-- ---------------------------------------------------------------------------
create table public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  condutor_id uuid not null,
  inicio timestamptz not null,
  fim timestamptz not null,
  destino text not null check (length(trim(destino)) between 3 and 200),
  motivo text not null check (length(trim(motivo)) between 5 and 400),
  passageiros integer not null check (passageiros between 1 and 60),
  origem text not null check (origem in ('reserva', 'solicitacao')),
  solicitacao_id uuid,
  situacao text not null default 'ativa' check (situacao in ('ativa', 'cancelada')),
  cancelado_em timestamptz,
  cancelado_por uuid,
  cancelado_motivo text check (length(trim(cancelado_motivo)) between 10 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  check (fim > inicio),
  check ((origem = 'solicitacao') = (solicitacao_id is not null)),
  check ((situacao = 'cancelada') = (cancelado_em is not null and cancelado_motivo is not null)),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id),
  foreign key (solicitacao_id, entidade_id) references public.solicitacoes (id, entidade_id)
);
create index agendamentos_veiculo_idx on public.agendamentos (veiculo_id, inicio);
create index agendamentos_condutor_idx on public.agendamentos (condutor_id, inicio);
create index agendamentos_entidade_idx on public.agendamentos (entidade_id, inicio);
create unique index agendamentos_solicitacao on public.agendamentos (solicitacao_id) where situacao = 'ativa';

create trigger auditar after insert or update on public.agendamentos for each row execute function app.auditar_sem();

-- Trava de agenda: CNH em dia e nenhum choque de horário do veículo nem do motorista.
-- Bloqueia as duas linhas antes de conferir: dois pedidos ao mesmo tempo não passam.
create function app.conferir_agenda(p_veiculo uuid, p_condutor uuid, p_inicio timestamptz, p_fim timestamptz, p_ignorar uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_c public.condutores;
  v_o public.agendamentos;
begin
  perform 1 from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  if not found then raise exception 'Escolha o veículo.' using errcode = 'P0001'; end if;
  select * into v_c from public.condutores where id = p_condutor and entidade_id = v_entidade for update;
  if v_c.id is null or not v_c.ativo then raise exception 'Escolha o motorista.' using errcode = 'P0001'; end if;
  if p_fim <= p_inicio then raise exception 'O fim precisa ser depois do início.' using errcode = 'P0001'; end if;
  if v_c.cnh_validade < (p_fim at time zone 'America/Fortaleza')::date then
    raise exception 'A CNH deste motorista está vencida nesse dia. Escolha outro motorista.' using errcode = 'P0001';
  end if;
  select * into v_o from public.agendamentos a
  where a.veiculo_id = p_veiculo and a.situacao = 'ativa' and a.inicio < p_fim and a.fim > p_inicio
    and a.id is distinct from p_ignorar
  limit 1;
  if v_o.id is not null then
    raise exception 'Este veículo já está reservado das % às % de %.',
      to_char(v_o.inicio at time zone 'America/Fortaleza', 'HH24:MI'), to_char(v_o.fim at time zone 'America/Fortaleza', 'HH24:MI'),
      to_char(v_o.inicio at time zone 'America/Fortaleza', 'DD/MM') using errcode = 'P0001';
  end if;
  if exists (select 1 from public.agendamentos a
             where a.condutor_id = p_condutor and a.situacao = 'ativa' and a.inicio < p_fim and a.fim > p_inicio
               and a.id is distinct from p_ignorar) then
    raise exception 'Este motorista já está em outro veículo nesse horário. Uma pessoa não pode estar em dois veículos ao mesmo tempo.'
      using errcode = 'P0001';
  end if;
end
$$;

create function public.reservar_veiculo(
  p_veiculo uuid, p_condutor uuid, p_data date, p_inicio time, p_fim time, p_passageiros integer, p_destino text, p_motivo text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral', 'responsavel_transporte', 'solicitante'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_data is null or p_data < app.hoje() then
    raise exception 'A data não pode ser de ontem ou antes.' using errcode = 'P0001';
  end if;
  perform app.conferir_agenda(p_veiculo, p_condutor, app.instante(p_data, p_inicio), app.instante(p_data, p_fim), null);
  begin
    insert into public.agendamentos (entidade_id, veiculo_id, condutor_id, inicio, fim, destino, motivo, passageiros, origem)
    values (v_entidade, p_veiculo, p_condutor, app.instante(p_data, p_inicio), app.instante(p_data, p_fim), trim(p_destino),
      trim(p_motivo), p_passageiros, 'reserva')
    returning id into v_id;
  exception when check_violation or not_null_violation then
    raise exception 'Confira os dados da reserva: algum campo está fora do formato.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- Aprovar o pedido é reservar o veículo e o motorista para ele.
create function public.aprovar_solicitacao(p_id uuid, p_veiculo uuid, p_condutor uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_s public.solicitacoes := app.solicitacao_para_decidir(p_id);
  v_id uuid;
begin
  if v_s.situacao <> 'aguardando' then
    raise exception 'Só se aprova pedido que está aguardando análise.' using errcode = 'P0001';
  end if;
  perform app.conferir_agenda(p_veiculo, p_condutor, v_s.saida_em, v_s.volta_em, null);
  insert into public.agendamentos (entidade_id, veiculo_id, condutor_id, inicio, fim, destino, motivo, passageiros, origem, solicitacao_id)
  values (v_s.entidade_id, p_veiculo, p_condutor, v_s.saida_em, v_s.volta_em, v_s.percurso, v_s.finalidade, v_s.passageiros,
    'solicitacao', v_s.id)
  returning id into v_id;
  update public.solicitacoes set situacao = 'aprovada', decidida_por = auth.uid(), decidida_em = now() where id = p_id;
  return v_id;
end
$$;

create function public.trocar_motorista(p_id uuid, p_condutor uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_a public.agendamentos;
begin
  if not coalesce(app.tem_papel('gestor_geral', 'responsavel_transporte'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_a from public.agendamentos where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_a.id is null then raise exception 'reserva não encontrada' using errcode = '42501'; end if;
  if v_a.situacao <> 'ativa' then raise exception 'Esta reserva foi cancelada.' using errcode = 'P0001'; end if;
  if v_a.condutor_id = p_condutor then raise exception 'Este já é o motorista da saída.' using errcode = 'P0001'; end if;
  perform app.conferir_agenda(v_a.veiculo_id, p_condutor, v_a.inicio, v_a.fim, v_a.id);
  update public.agendamentos set condutor_id = p_condutor where id = p_id;
end
$$;

create function public.cancelar_agendamento(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_a public.agendamentos;
begin
  select * into v_a from public.agendamentos where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_a.id is null or not (v_a.criado_por = auth.uid() or coalesce(app.tem_papel('gestor_geral', 'responsavel_transporte'), false)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_a.situacao <> 'ativa' then raise exception 'Esta reserva já foi cancelada.' using errcode = 'P0001'; end if;
  if v_a.origem = 'solicitacao' then
    raise exception 'Esta reserva veio de uma solicitação: cancele pela solicitação.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.viagens v where v.agendamento_id = p_id) then
    raise exception 'O veículo já saiu da garagem nesta reserva. Ela não pode mais ser cancelada.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.agendamentos set situacao = 'cancelada', cancelado_em = now(), cancelado_por = auth.uid(), cancelado_motivo = trim(p_motivo)
  where id = p_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Garagem e mapa diário (T34, T35)
-- ---------------------------------------------------------------------------
create table public.viagens (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  condutor_id uuid not null,
  agendamento_id uuid,
  saida_em timestamptz not null default now(),
  odometro_saida integer not null check (odometro_saida between 0 and 999999),
  saida_por uuid default auth.uid(),
  retorno_em timestamptz,
  odometro_retorno integer check (odometro_retorno between 0 and 999999),
  retorno_por uuid,
  pernoite boolean not null default false,
  visto_por uuid,
  visto_em timestamptz,
  unique (id, entidade_id),
  check ((retorno_em is null) = (odometro_retorno is null)),
  check (odometro_retorno is null or odometro_retorno >= odometro_saida),
  check (retorno_em is null or retorno_em >= saida_em),
  check ((visto_em is null) = (visto_por is null)),
  check (visto_em is null or retorno_em is not null),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id),
  foreign key (agendamento_id, entidade_id) references public.agendamentos (id, entidade_id)
);
create unique index viagens_aberta on public.viagens (veiculo_id) where retorno_em is null;
create index viagens_veiculo_idx on public.viagens (veiculo_id, saida_em);
create index viagens_condutor_idx on public.viagens (condutor_id);
create index viagens_agendamento_idx on public.viagens (agendamento_id);
create index viagens_entidade_idx on public.viagens (entidade_id, saida_em);

create trigger auditar after insert or update on public.viagens for each row execute function app.auditar_sem();

-- A viagem é de um pedido meu? (para o visto e a leitura de quem pediu)
create function app.viagem_do_meu_pedido(p_agendamento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.agendamentos a join public.solicitacoes s on s.id = a.solicitacao_id
    where a.id = p_agendamento and s.solicitante_id = auth.uid())
$$;
create function app.sou_o_condutor(p_condutor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.condutores c where c.id = p_condutor and c.usuario_id = auth.uid())
$$;
grant execute on function app.viagem_do_meu_pedido(uuid), app.sou_o_condutor(uuid) to authenticated;

create function public.registrar_saida(p_veiculo uuid, p_condutor uuid, p_odometro integer) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_c public.condutores;
  v_minimo integer;
  v_agenda uuid;
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('guarda', 'responsavel_transporte', 'gestor_geral'), false)
     or not app.pode_ver_veiculo(p_veiculo) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  perform 1 from public.veiculos v where v.id = p_veiculo and v.entidade_id = v_entidade for update;
  select greatest(v.odometro, coalesce((select max(x.odometro_retorno) from public.viagens x where x.veiculo_id = v.id), 0))
  into v_minimo from public.veiculos v where v.id = p_veiculo;
  select * into v_c from public.condutores where id = p_condutor and entidade_id = v_entidade for update;
  if v_c.id is null or not v_c.ativo then raise exception 'Escolha quem leva o veículo.' using errcode = 'P0001'; end if;
  if v_c.usuario_id = auth.uid() then
    raise exception 'Quem guarda os veículos não registra a própria saída. Peça a outra pessoa.' using errcode = 'P0001';
  end if;
  if v_c.cnh_validade < app.hoje() then
    raise exception 'A CNH deste motorista está vencida. Ele não pode levar o veículo.' using errcode = 'P0001';
  end if;
  if p_odometro is null or p_odometro < v_minimo then
    raise exception 'O hodômetro não pode ser menor que o último (% km).', v_minimo using errcode = 'P0001';
  end if;
  if exists (select 1 from public.viagens x where x.condutor_id = p_condutor and x.retorno_em is null) then
    raise exception 'Este motorista está com outro veículo. Registre a entrada dele antes.' using errcode = 'P0001';
  end if;
  -- A reserva ativa do veículo neste horário (com folga de 2 horas para sair antes).
  select a.id into v_agenda from public.agendamentos a
  where a.veiculo_id = p_veiculo and a.situacao = 'ativa' and now() between a.inicio - interval '2 hours' and a.fim
  order by abs(extract(epoch from a.inicio - now())) limit 1;
  begin
    insert into public.viagens (entidade_id, veiculo_id, condutor_id, agendamento_id, odometro_saida)
    values (v_entidade, p_veiculo, p_condutor, v_agenda, p_odometro)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Este veículo já está fora. Registre a entrada antes.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

create function public.registrar_entrada(p_id uuid, p_odometro integer, p_pernoite boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_v public.viagens;
begin
  if not coalesce(app.tem_papel('guarda', 'responsavel_transporte', 'gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_v from public.viagens where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_v.id is null or not app.pode_ver_veiculo(v_v.veiculo_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_v.retorno_em is not null then raise exception 'A entrada deste veículo já foi registrada.' using errcode = 'P0001'; end if;
  if p_odometro is null or p_odometro < v_v.odometro_saida then
    raise exception 'O hodômetro não pode ser menor que o da saída (% km).', v_v.odometro_saida using errcode = 'P0001';
  end if;
  update public.viagens
  set retorno_em = now(), odometro_retorno = p_odometro, retorno_por = auth.uid(), pernoite = coalesce(p_pernoite, false)
  where id = p_id;
end
$$;

-- Visto no mapa diário: quem pediu, o responsável ou o gestor; nunca o próprio motorista.
create function public.dar_visto_viagem(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_v public.viagens;
begin
  select * into v_v from public.viagens where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_v.id is null or not (coalesce(app.tem_papel('gestor_geral'), false)
      or (coalesce(app.tem_papel('responsavel_transporte'), false) and app.veiculo_na_minha_unidade(v_v.veiculo_id))
      or app.viagem_do_meu_pedido(v_v.agendamento_id)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if app.sou_o_condutor(v_v.condutor_id) then
    raise exception 'O motorista não dá visto na própria viagem.' using errcode = 'P0001';
  end if;
  if v_v.retorno_em is null then raise exception 'O visto vem depois da volta do veículo.' using errcode = 'P0001'; end if;
  if v_v.visto_em is not null then raise exception 'Esta viagem já tem visto.' using errcode = 'P0001'; end if;
  update public.viagens set visto_por = auth.uid(), visto_em = now() where id = p_id;
end
$$;

-- Cancelar o pedido; se já estava aprovado, a reserva cai junto (antes de o veículo sair).
create function public.cancelar_solicitacao(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_s public.solicitacoes;
begin
  select * into v_s from public.solicitacoes where id = p_id and entidade_id = app.entidade_atual() for update;
  if v_s.id is null or not (v_s.solicitante_id = auth.uid() or app.decide_na_unidade(v_s.unidade_id)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_s.situacao not in ('em_autorizacao', 'aguardando', 'aprovada') then
    raise exception 'Este pedido já foi recusado ou cancelado.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.agendamentos a join public.viagens v on v.agendamento_id = a.id where a.solicitacao_id = p_id) then
    raise exception 'O veículo já saiu da garagem neste pedido. Ele não pode mais ser cancelado.' using errcode = 'P0001';
  end if;
  update public.agendamentos set situacao = 'cancelada', cancelado_em = now(), cancelado_por = auth.uid(),
    cancelado_motivo = trim(p_motivo)
  where solicitacao_id = p_id and situacao = 'ativa';
  update public.solicitacoes set situacao = 'cancelada', cancelado_em = now(), cancelado_motivo = trim(p_motivo) where id = p_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Permissões e RLS
-- ---------------------------------------------------------------------------
revoke execute on function app.travar_numero(uuid, text), app.conferir_agenda(uuid, uuid, timestamptz, timestamptz, uuid),
  app.solicitacao_para_decidir(uuid) from public, anon, authenticated;
revoke execute on function
  public.salvar_condutor(uuid, uuid, text, text, text, text, text, text, text, date, date, text[], uuid, boolean),
  public.ver_documentos_condutor(uuid), public.registrar_termo_condutor(uuid), public.condutores_disponiveis(),
  public.registrar_transferencia(uuid, uuid, uuid, date, text, date, text, uuid, integer, text, text[], text, text),
  public.confirmar_transferencia(uuid), public.cancelar_transferencia(uuid, text),
  public.enviar_solicitacao(uuid, text, date, time, date, time, text, text, integer, text, boolean, integer, text, text, text, text, boolean, boolean),
  public.decidir_autorizacao(uuid, boolean, text), public.recusar_solicitacao(uuid, text),
  public.aprovar_solicitacao(uuid, uuid, uuid), public.cancelar_solicitacao(uuid, text),
  public.reservar_veiculo(uuid, uuid, date, time, time, integer, text, text), public.trocar_motorista(uuid, uuid),
  public.cancelar_agendamento(uuid, text), public.registrar_saida(uuid, uuid, integer),
  public.registrar_entrada(uuid, integer, boolean), public.dar_visto_viagem(uuid) from public, anon;
grant execute on function
  public.salvar_condutor(uuid, uuid, text, text, text, text, text, text, text, date, date, text[], uuid, boolean),
  public.ver_documentos_condutor(uuid), public.registrar_termo_condutor(uuid), public.condutores_disponiveis(),
  public.registrar_transferencia(uuid, uuid, uuid, date, text, date, text, uuid, integer, text, text[], text, text),
  public.confirmar_transferencia(uuid), public.cancelar_transferencia(uuid, text),
  public.enviar_solicitacao(uuid, text, date, time, date, time, text, text, integer, text, boolean, integer, text, text, text, text, boolean, boolean),
  public.decidir_autorizacao(uuid, boolean, text), public.recusar_solicitacao(uuid, text),
  public.aprovar_solicitacao(uuid, uuid, uuid), public.cancelar_solicitacao(uuid, text),
  public.reservar_veiculo(uuid, uuid, date, time, time, integer, text, text), public.trocar_motorista(uuid, uuid),
  public.cancelar_agendamento(uuid, text), public.registrar_saida(uuid, uuid, integer),
  public.registrar_entrada(uuid, integer, boolean), public.dar_visto_viagem(uuid) to authenticated;

alter table public.condutores enable row level security;
alter table public.transferencias enable row level security;
alter table public.solicitacoes enable row level security;
alter table public.agendamentos enable row level security;
alter table public.viagens enable row level security;

-- CPF, RG e número da CNH ficam fora da leitura direta (passam por ver_documentos_condutor).
grant select (id, entidade_id, unidade_id, usuario_id, nome, matricula, vinculo, cnh_categoria, primeira_habilitacao, cnh_validade,
  cursos, termo_assinado_em, ativo, cpf_meio, cnh_final, criado_em, criado_por) on public.condutores to authenticated;
grant select on public.transferencias, public.solicitacoes, public.agendamentos, public.viagens to authenticated;

create policy condutores_le on public.condutores for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('gestor_geral', 'controle_interno', 'guarda')) or app.decide_na_unidade(unidade_id)));
create policy transferencias_le on public.transferencias for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_transferencia(id));
create policy solicitacoes_le on public.solicitacoes for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (solicitante_id = (select auth.uid()) or (select app.tem_papel('controle_interno')) or app.decide_na_unidade(unidade_id)));
-- A agenda é da entidade toda: quem reserva precisa ver o choque de horário.
create policy agendamentos_le on public.agendamentos for select to authenticated
  using (entidade_id = (select app.entidade_atual()));
create policy viagens_le on public.viagens for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('gestor_geral', 'controle_interno'))
              or ((select app.tem_papel('responsavel_transporte', 'guarda')) and app.veiculo_na_minha_unidade(veiculo_id))
              or app.sou_o_condutor(condutor_id) or app.viagem_do_meu_pedido(agendamento_id)));

-- A trilha do gestor: já com as tabelas da 8f e da 8g, que andam em paralelo (a última a entrar não apaga as outras).
alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos', 'fechamentos', 'pacotes_sim', 'correcoes_sim',
           'alertas_tratados',
           -- 8a
           'condutores', 'transferencias', 'solicitacoes', 'agendamentos', 'viagens',
           -- 8f
           'pedidos', 'pedido_movimentos', 'assinaturas',
           -- 8g
           'chamados', 'chamado_mensagens', 'comunicado_leituras']));

-- ---------------------------------------------------------------------------
-- Anexos: gancho para donos novos. Os antigos respondem como antes; um dono novo
-- cria app.anexo_ve_<dono>(uuid, text) e app.anexo_pode_<dono>(uuid). Assim cada parte
-- da etapa 8 não reescreve estas duas funções (a 8f e a 8g trazem o mesmo texto).
-- ---------------------------------------------------------------------------
create or replace function app.pode_ver_anexo(p_dono_tipo text, p_dono_id uuid, p_categoria text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_ok boolean;
begin
  if p_dono_tipo in ('entidade', 'fornecedor', 'veiculo', 'locacao', 'cessao', 'destinacao', 'baixa', 'abastecimento',
                     'ordem_servico', 'correcao', 'fechamento') then
    return coalesce(case p_dono_tipo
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
    end, false);
  end if;
  if p_dono_tipo !~ '^[a-z_]+$' or to_regprocedure('app.anexo_ve_' || p_dono_tipo || '(uuid, text)') is null then
    return false;
  end if;
  execute format('select app.%I($1, $2)', 'anexo_ve_' || p_dono_tipo) into v_ok using p_dono_id, p_categoria;
  return coalesce(v_ok, false);
end
$$;

create or replace function app.pode_anexar(p_dono_tipo text, p_dono_id uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_ok boolean;
begin
  if p_dono_tipo in ('entidade', 'fornecedor', 'veiculo', 'locacao', 'cessao', 'destinacao', 'baixa', 'abastecimento',
                     'ordem_servico', 'correcao', 'fechamento') then
    return coalesce(case p_dono_tipo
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
    end, false);
  end if;
  if p_dono_tipo !~ '^[a-z_]+$' or to_regprocedure('app.anexo_pode_' || p_dono_tipo || '(uuid)') is null then
    return false;
  end if;
  execute format('select app.%I($1)', 'anexo_pode_' || p_dono_tipo) into v_ok using p_dono_id;
  return coalesce(v_ok, false);
end
$$;

-- Donos da 8a. O guarda vê o condutor, mas não os documentos dele.
create function app.anexo_ve_condutor(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.pode_ver_condutor(p_id) and (app.tem_papel('gestor_geral', 'controle_interno') or not app.tem_papel('guarda'))
$$;
create function app.anexo_pode_condutor(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.tem_papel('gestor_geral')
    and exists (select 1 from public.condutores c where c.id = p_id and c.entidade_id = app.entidade_atual())
$$;
create function app.anexo_ve_transferencia(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$ select app.pode_ver_transferencia(p_id) $$;
create function app.anexo_pode_transferencia(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.transferencias t
                 where t.id = p_id and t.entidade_id = app.entidade_atual() and t.situacao <> 'cancelada'
                   and (app.tem_papel('gestor_geral') or t.recebedor_id = auth.uid()))
$$;
create function app.anexo_ve_solicitacao(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$ select app.pode_ver_solicitacao(p_id) $$;
create function app.anexo_pode_solicitacao(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.solicitacoes s
                 where s.id = p_id and s.entidade_id = app.entidade_atual() and s.situacao <> 'cancelada'
                   and (s.solicitante_id = auth.uid() or app.decide_na_unidade(s.unidade_id)))
$$;
revoke execute on function app.anexo_ve_condutor(uuid, text), app.anexo_pode_condutor(uuid),
  app.anexo_ve_transferencia(uuid, text), app.anexo_pode_transferencia(uuid),
  app.anexo_ve_solicitacao(uuid, text), app.anexo_pode_solicitacao(uuid) from public, anon, authenticated;
