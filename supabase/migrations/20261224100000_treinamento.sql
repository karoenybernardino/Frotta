-- Etapa 8e: treinamento por perfil e certificado (T07, RF22).
-- Plano: docs/fases/etapa-8e-treinamento.md. Prova: supabase/tests/treinamento.test.sql.
-- O conteúdo das lições vive no código (src/lib/treinamento); o banco guarda só quem concluiu o quê.
-- Compatível com o app anterior: só acrescenta tabelas e funções.

create table public.licoes_concluidas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  usuario_id uuid not null,
  trilha text not null check (trilha in ('gestor', 'operador', 'fiscal', 'motorista', 'controle')),
  licao text not null check (licao ~ '^[a-z0-9-]{3,60}$'),
  concluida_em timestamptz not null default now(),
  unique (usuario_id, trilha, licao),
  foreign key (usuario_id, entidade_id) references public.usuarios (id, entidade_id)
);
create index licoes_concluidas_entidade_idx on public.licoes_concluidas (entidade_id, usuario_id);

create table public.certificados_treinamento (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  usuario_id uuid not null,
  trilha text not null check (trilha in ('gestor', 'operador', 'fiscal', 'motorista', 'controle')),
  codigo text not null check (codigo ~ '^TRE-[0-9]{4}-[0-9]{4}$'),
  emitido_em timestamptz not null default now(),
  unique (usuario_id, trilha),
  unique (entidade_id, codigo),
  foreign key (usuario_id, entidade_id) references public.usuarios (id, entidade_id)
);
create trigger auditar after insert on public.certificados_treinamento for each row execute function app.auditar_sem();

-- Lição e certificado não se alteram nem se apagam: o certificado vale como comprovação ao controle interno.
create function app.treinamento_imutavel() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'O registro do treinamento não se altera nem se apaga.' using errcode = 'P0001';
end
$$;
create trigger imutavel before update or delete on public.licoes_concluidas for each row execute function app.treinamento_imutavel();
create trigger imutavel before update or delete on public.certificados_treinamento for each row execute function app.treinamento_imutavel();

-- Marca uma lição como feita, para quem chama. Repetir não muda nada.
create function public.concluir_licao(p_trilha text, p_licao text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or auth.uid() is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_trilha is null or p_trilha not in ('gestor', 'operador', 'fiscal', 'motorista', 'controle') or p_licao is null or p_licao !~ '^[a-z0-9-]{3,60}$' then
    raise exception 'Lição não encontrada.' using errcode = 'P0001';
  end if;
  insert into public.licoes_concluidas (entidade_id, usuario_id, trilha, licao)
  values (v_entidade, auth.uid(), p_trilha, p_licao)
  on conflict (usuario_id, trilha, licao) do nothing;
end
$$;

-- Emite o certificado se todas as lições da trilha (a lista vem do app) estão feitas. Pedir de novo devolve o mesmo código.
create function public.emitir_certificado(p_trilha text, p_licoes text[]) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_codigo text; v_ano integer; v_n integer;
begin
  if v_entidade is null or auth.uid() is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select codigo into v_codigo from public.certificados_treinamento where usuario_id = auth.uid() and trilha = p_trilha;
  if v_codigo is not null then
    return v_codigo;
  end if;
  if p_licoes is null or cardinality(p_licoes) = 0
     or (select count(distinct l.licao) from public.licoes_concluidas l
         where l.usuario_id = auth.uid() and l.trilha = p_trilha and l.licao = any (p_licoes)) < (select count(distinct x) from unnest(p_licoes) x) then
    raise exception 'Faltam lições para terminar a trilha.' using errcode = 'P0001';
  end if;
  perform app.travar_numero(v_entidade, 'certificado');
  v_ano := extract(year from app.hoje())::integer;
  select count(*) + 1 into v_n from public.certificados_treinamento where entidade_id = v_entidade and codigo like 'TRE-' || v_ano || '-%';
  v_codigo := 'TRE-' || v_ano || '-' || lpad(v_n::text, 4, '0');
  insert into public.certificados_treinamento (entidade_id, usuario_id, trilha, codigo) values (v_entidade, auth.uid(), p_trilha, v_codigo);
  return v_codigo;
end
$$;

alter table public.licoes_concluidas enable row level security;
alter table public.certificados_treinamento enable row level security;
grant select on public.licoes_concluidas, public.certificados_treinamento to authenticated;
-- Cada um vê o seu; o gestor, o controle interno e o administrador veem os da entidade (comprovação).
create policy licoes_le on public.licoes_concluidas for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (usuario_id = (select auth.uid()) or (select app.tem_papel('gestor_geral', 'controle_interno', 'administrador'))));
create policy certificados_le on public.certificados_treinamento for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and (usuario_id = (select auth.uid()) or (select app.tem_papel('gestor_geral', 'controle_interno', 'administrador'))));

revoke execute on function app.treinamento_imutavel() from public, anon, authenticated;
revoke execute on function public.concluir_licao(text, text), public.emitir_certificado(text, text[]) from public, anon, authenticated;
grant execute on function public.concluir_licao(text, text), public.emitir_certificado(text, text[]) to authenticated;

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
           'ocorrencias',
           -- 8e
           'certificados_treinamento']));
