-- Etapa 8c: o app do motorista (PWA em /m): hoje, meu cadastro, ocorrência com fila sem internet.
-- Plano: docs/fases/etapa-8c-app-motorista.md. Prova: supabase/tests/app_motorista.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta tabela e funções.
-- Foto e GPS ficam de fora até o RIPD (docs/lgpd/pacote-lgpd.md, seção 11).

create function app.rotulo_veiculo(p_veiculo uuid) returns text
language sql stable security definer set search_path = '' as $$
  select left(coalesce(v.placa, 'sem placa') || ', ' || v.marca || ' ' || v.modelo, 80) from public.veiculos v where v.id = p_veiculo
$$;

-- O condutor ligado ao login de quem chama.
create function app.meu_condutor() returns uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.condutores c where c.usuario_id = auth.uid() and c.entidade_id = app.entidade_atual() and c.ativo
$$;

create table public.ocorrencias (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  condutor_id uuid not null,
  viagem_id uuid not null,
  tipo text not null check (tipo in ('avaria', 'pneu', 'acidente', 'multa', 'outro')),
  descricao text not null check (length(trim(descricao)) between 5 and 500),
  ocorreu_em timestamptz not null, -- a hora do aparelho: pode chegar horas depois, sem sinal
  recebida_em timestamptz not null default now(),
  chave uuid not null, -- gerada no aparelho: reenviar a mesma ocorrência não duplica
  unique (id, entidade_id),
  unique (entidade_id, chave),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id),
  foreign key (viagem_id, entidade_id) references public.viagens (id, entidade_id)
);
create index ocorrencias_veiculo_idx on public.ocorrencias (veiculo_id, ocorreu_em desc);
create index ocorrencias_condutor_idx on public.ocorrencias (condutor_id, ocorreu_em desc);
create trigger auditar after insert on public.ocorrencias for each row execute function app.auditar_sem();

-- Ocorrência não se altera nem se apaga.
create function app.ocorrencia_imutavel() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Ocorrência não se altera nem se apaga.' using errcode = 'P0001';
end
$$;
create trigger imutavel before update or delete on public.ocorrencias for each row execute function app.ocorrencia_imutavel();

-- Registra a ocorrência de uma viagem do próprio motorista. Mesma chave, mesma ocorrência: devolve a que já existe.
create function public.registrar_ocorrencia(p_chave uuid, p_veiculo uuid, p_tipo text, p_descricao text, p_ocorreu_em timestamptz) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_condutor uuid := app.meu_condutor(); v_viagem uuid; v_id uuid;
begin
  if v_entidade is null or v_condutor is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select id into v_id from public.ocorrencias where entidade_id = v_entidade and chave = p_chave;
  if v_id is not null then
    return v_id;
  end if;
  if p_tipo not in ('avaria', 'pneu', 'acidente', 'multa', 'outro') then
    raise exception 'Escolha o tipo da ocorrência.' using errcode = 'P0001';
  end if;
  if p_descricao is null or length(trim(p_descricao)) < 5 then
    raise exception 'Conte o que aconteceu (pelo menos 5 letras).' using errcode = 'P0001';
  end if;
  if p_ocorreu_em is null or p_ocorreu_em > now() + interval '5 minutes' or p_ocorreu_em < now() - interval '7 days' then
    raise exception 'A hora da ocorrência não confere com a do sistema. Confira a data do aparelho.' using errcode = 'P0001';
  end if;
  select v.id into v_viagem from public.viagens v
  where v.entidade_id = v_entidade and v.condutor_id = v_condutor and v.veiculo_id = p_veiculo
    and p_ocorreu_em >= v.saida_em and (v.retorno_em is null or p_ocorreu_em <= v.retorno_em)
  order by v.saida_em desc limit 1;
  if v_viagem is null then
    raise exception 'Não há viagem sua com este veículo nesse horário.' using errcode = 'P0001';
  end if;
  insert into public.ocorrencias (entidade_id, veiculo_id, condutor_id, viagem_id, tipo, descricao, ocorreu_em, chave)
  values (v_entidade, p_veiculo, v_condutor, v_viagem, p_tipo, trim(p_descricao), p_ocorreu_em, p_chave)
  returning id into v_id;
  return v_id;
end
$$;

-- O que o motorista vê no celular: o próprio cadastro, a agenda dele e a viagem em curso.
create function public.meu_cadastro() returns table (id uuid, nome text, matricula text, cnh_categoria text, cnh_validade date, cursos text[],
  termo_assinado_em timestamptz, hoje date)
language sql stable security definer set search_path = '' as $$
  select c.id, c.nome, c.matricula, c.cnh_categoria, c.cnh_validade, c.cursos, c.termo_assinado_em, app.hoje()
  from public.condutores c where c.id = app.meu_condutor()
$$;

create function public.minha_agenda() returns table (id uuid, veiculo_id uuid, veiculo text, inicio timestamptz, fim timestamptz, destino text, passageiros integer)
language sql stable security definer set search_path = '' as $$
  select a.id, a.veiculo_id, app.rotulo_veiculo(a.veiculo_id), a.inicio, a.fim, a.destino, a.passageiros
  from public.agendamentos a
  where a.entidade_id = app.entidade_atual() and a.condutor_id = app.meu_condutor() and a.situacao = 'ativa'
    and a.fim >= now() and a.inicio < now() + interval '3 days'
  order by a.inicio
$$;

create function public.minha_viagem() returns table (id uuid, veiculo_id uuid, veiculo text, saida_em timestamptz, odometro_saida integer)
language sql stable security definer set search_path = '' as $$
  select v.id, v.veiculo_id, app.rotulo_veiculo(v.veiculo_id), v.saida_em, v.odometro_saida
  from public.viagens v
  where v.entidade_id = app.entidade_atual() and v.condutor_id = app.meu_condutor() and v.retorno_em is null
$$;

create function public.minhas_ocorrencias() returns table (id uuid, veiculo text, tipo text, descricao text, ocorreu_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, app.rotulo_veiculo(o.veiculo_id), o.tipo, o.descricao, o.ocorreu_em
  from public.ocorrencias o
  where o.entidade_id = app.entidade_atual() and o.condutor_id = app.meu_condutor()
  order by o.ocorreu_em desc limit 30
$$;

alter table public.ocorrencias enable row level security;
grant select on public.ocorrencias to authenticated;
create policy ocorrencias_le on public.ocorrencias for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('gestor_geral', 'controle_interno')) or ((select app.tem_papel('responsavel_transporte', 'guarda')) and app.veiculo_na_minha_unidade(veiculo_id))
              or condutor_id = (select app.meu_condutor())));

revoke execute on function app.rotulo_veiculo(uuid), app.meu_condutor(), app.ocorrencia_imutavel() from public, anon, authenticated;
grant execute on function app.meu_condutor() to authenticated;
revoke execute on function public.registrar_ocorrencia(uuid, uuid, text, text, timestamptz), public.meu_cadastro(), public.minha_agenda(),
  public.minha_viagem(), public.minhas_ocorrencias() from public, anon, authenticated;
grant execute on function public.registrar_ocorrencia(uuid, uuid, text, text, timestamptz), public.meu_cadastro(), public.minha_agenda(),
  public.minha_viagem(), public.minhas_ocorrencias() to authenticated;

-- A trilha do gestor: a lista inteira (a última migration a reescrever esta política tem de trazer todas).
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
           'ocorrencias']));
