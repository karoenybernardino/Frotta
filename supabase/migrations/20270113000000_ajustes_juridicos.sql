-- Correções da revisão jurídica, parte D: ajustes.
-- Compatível com o app anterior: acrescenta colunas, tabelas e funções; afrouxa um check.
-- responder_pedido_lai passa a exigir a autoridade de recurso cadastrada quando nega (LAI, art. 11, § 4º).

-- O que a entidade cadastra: portal oficial, autoridade de recurso da LAI e ato que aceita assinatura com senha.
create table public.entidade_publico (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null unique references public.entidades (id),
  site_oficial text check (site_oficial ~ '^https?://[^[:space:]<>"]{3,200}$'),
  autoridade_recurso text check (length(trim(autoridade_recurso)) between 3 and 120),
  ato_assinatura_numero text check (length(trim(ato_assinatura_numero)) between 1 and 40),
  ato_assinatura_data date,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check ((ato_assinatura_numero is null) = (ato_assinatura_data is null))
);
alter table public.entidade_publico enable row level security;
grant select on public.entidade_publico to authenticated;
create policy entidade_publico_le on public.entidade_publico for select to authenticated
  using (entidade_id = (select app.entidade_atual()) or (select app.eh_equipe()));
create trigger auditar after insert or update on public.entidade_publico for each row execute function app.auditar_sem();

create function public.salvar_dados_publicos(p_site text, p_autoridade text, p_ato_numero text, p_ato_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('administrador');
begin
  if p_ato_data > app.hoje() then
    raise exception 'A data do ato não pode ser futura.' using errcode = 'P0001';
  end if;
  begin
    insert into public.entidade_publico (entidade_id, site_oficial, autoridade_recurso, ato_assinatura_numero, ato_assinatura_data)
    values (v_entidade, nullif(trim(p_site), ''), nullif(trim(p_autoridade), ''), nullif(trim(p_ato_numero), ''), p_ato_data)
    on conflict (entidade_id) do update set site_oficial = excluded.site_oficial, autoridade_recurso = excluded.autoridade_recurso,
      ato_assinatura_numero = excluded.ato_assinatura_numero, ato_assinatura_data = excluded.ato_assinatura_data,
      criado_por = auth.uid(), criado_em = now();
  exception when check_violation then
    raise exception 'Confira o endereço (comece com https://), a autoridade e o ato (número e data juntos).' using errcode = 'P0001';
  end;
end
$$;

-- Só com o portal ligado.
create function public.portal_site_oficial(p_cnpj text) returns text
language sql stable security definer set search_path = '' as $$
  select p.site_oficial from public.entidade_publico p where p.entidade_id = app.portal_entidade(p_cnpj)
$$;

-- Assinatura: o tipo fica gravado. Hoje só existe senha; icp_brasil é etapa própria.
alter table public.assinaturas add column tipo text not null default 'senha' check (tipo in ('senha', 'icp_brasil'));

drop function public.conferir_assinatura(text);
create function public.conferir_assinatura(p_codigo text)
returns table (titulo text, protocolo text, versao integer, emitido_em timestamptz, sha256 text, assinante text, cargo text, assinada_em timestamptz, tipo text)
language sql stable security definer set search_path = '' as $$
  select d.titulo, d.protocolo, d.versao, d.criado_em, d.sha256, u.nome, a.cargo, a.assinada_em, a.tipo
  from public.documentos d
  left join public.assinaturas a on a.documento_id = d.id and a.situacao = 'assinada'
  left join public.usuarios u on u.id = a.assinante_id
  where d.cancelado_em is null and d.caminho is not null
    and (d.codigo = upper(trim(p_codigo)) or exists (
          select 1 from public.assinaturas x where x.documento_id = d.id and x.codigo = upper(trim(p_codigo)) and x.situacao = 'assinada'))
  order by a.assinada_em
$$;
grant execute on function public.conferir_assinatura(text) to anon, authenticated;
grant execute on function public.salvar_dados_publicos(text, text, text, date) to authenticated;
revoke execute on function public.salvar_dados_publicos(text, text, text, date) from public, anon;
revoke execute on function public.portal_site_oficial(text) from public;
grant execute on function public.portal_site_oficial(text) to anon, authenticated;

-- Nota do motorista: pedido de revisão, respondido por uma pessoa (LGPD, art. 20).
create table public.revisoes_score (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  condutor_id uuid not null,
  motivo text not null check (length(trim(motivo)) between 15 and 500),
  pedida_em timestamptz not null default now(),
  resposta text check (length(trim(resposta)) between 15 and 1000),
  respondida_em timestamptz,
  respondida_por uuid,
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id),
  check ((resposta is null) = (respondida_em is null))
);
create unique index revisoes_score_aberta on public.revisoes_score (condutor_id) where respondida_em is null;
create index revisoes_score_entidade_idx on public.revisoes_score (entidade_id, pedida_em desc);
alter table public.revisoes_score enable row level security;
grant select on public.revisoes_score to authenticated;
create policy revisoes_score_le on public.revisoes_score for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (condutor_id = (select app.meu_condutor()) or (select app.tem_papel('gestor_geral', 'controle_interno'))));
create trigger auditar after insert or update on public.revisoes_score for each row execute function app.auditar_sem('motivo', 'resposta');

create function public.pedir_revisao_score(p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_condutor uuid := app.meu_condutor();
begin
  if v_condutor is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_motivo is null or length(trim(p_motivo)) not between 15 and 500 then
    raise exception 'Explique o motivo (de 15 a 500 letras).' using errcode = 'P0001';
  end if;
  begin
    insert into public.revisoes_score (entidade_id, condutor_id, motivo) values (app.entidade_atual(), v_condutor, trim(p_motivo));
  exception when unique_violation then
    raise exception 'Você já tem um pedido esperando resposta.' using errcode = 'P0001';
  end;
end
$$;

create function public.responder_revisao_score(p_id uuid, p_resposta text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('gestor_geral', 'controle_interno');
begin
  if p_resposta is null or length(trim(p_resposta)) not between 15 and 1000 then
    raise exception 'Justifique a resposta (de 15 a 1000 letras).' using errcode = 'P0001';
  end if;
  update public.revisoes_score set resposta = trim(p_resposta), respondida_em = now(), respondida_por = auth.uid()
  where id = p_id and entidade_id = v_entidade and respondida_em is null and condutor_id is distinct from app.meu_condutor();
  if not found then
    raise exception 'Pedido já respondido, ou é o seu próprio.' using errcode = 'P0001';
  end if;
end
$$;
revoke execute on function public.pedir_revisao_score(text), public.responder_revisao_score(uuid, text) from public, anon;
grant execute on function public.pedir_revisao_score(text), public.responder_revisao_score(uuid, text) to authenticated;

-- Pedidos do titular: os demais direitos do art. 18 e a revisão do art. 20.
alter table public.pedidos_titular drop constraint pedidos_titular_tipo_check;
alter table public.pedidos_titular add constraint pedidos_titular_tipo_check check (tipo in
  ('acesso', 'correcao', 'portabilidade', 'eliminacao', 'confirmacao', 'bloqueio', 'compartilhamento', 'oposicao', 'revisao'));

-- LAI: aviso de recurso na negativa e o recurso ligado ao pedido (arts. 11, § 4º, e 15).
alter table public.pedidos_lai add column respondido_por uuid, add column recurso_aviso text;
alter table public.pedidos_lai add constraint pedidos_lai_id_entidade unique (id, entidade_id);
create or replace function public.responder_pedido_lai(p_id uuid, p_decisao text, p_resposta text, p_fundamento text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_com_papel('gestor_geral', 'controle_interno');
  v_autoridade text;
begin
  if p_decisao is null or p_decisao not in ('atendido', 'parcial', 'negado') then
    raise exception 'Escolha a decisão.' using errcode = 'P0001';
  end if;
  if p_resposta is null or length(trim(p_resposta)) not between 15 and 2000 then
    raise exception 'Escreva a resposta com pelo menos 15 letras.' using errcode = 'P0001';
  end if;
  if p_decisao <> 'atendido' and length(trim(coalesce(p_fundamento, ''))) < 5 then
    raise exception 'Informe o fundamento legal do que foi negado.' using errcode = 'P0001';
  end if;
  if p_decisao <> 'atendido' then
    select p.autoridade_recurso into v_autoridade from public.entidade_publico p where p.entidade_id = v_entidade;
    if v_autoridade is null then
      raise exception 'Antes de negar, o administrador precisa cadastrar a autoridade que julga o recurso (Dados da entidade).' using errcode = 'P0001';
    end if;
  end if;
  update public.pedidos_lai set respondido_por = auth.uid(),
    recurso_aviso = case when p_decisao = 'atendido' then null
      else 'Cabe recurso em 10 dias, contados de quando você tomar ciência desta resposta, dirigido a ' || v_autoridade || ' (Lei 12.527, art. 15).' end,
    decisao = p_decisao, resposta = trim(p_resposta),
    fundamento = case when p_decisao = 'atendido' then null else trim(p_fundamento) end, respondido_em = now()
  where id = p_id and entidade_id = v_entidade and decisao is null;
  if not found then
    raise exception 'Este pedido já foi respondido.' using errcode = 'P0001';
  end if;
end
$$;

create table public.recursos_lai (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  pedido_id uuid not null unique,
  ciencia_em date not null,
  recebido_em date not null,
  texto text not null check (length(trim(texto)) between 15 and 2000),
  autoridade text not null check (length(trim(autoridade)) between 3 and 120),
  decisao text check (decisao in ('atendido', 'parcial', 'negado')),
  resposta text check (length(trim(resposta)) between 15 and 2000),
  decidido_em timestamptz,
  decidido_por uuid,
  criado_em timestamptz not null default now(),
  foreign key (pedido_id, entidade_id) references public.pedidos_lai (id, entidade_id),
  check (recebido_em >= ciencia_em),
  check ((decisao is null) = (decidido_em is null))
);
create index recursos_lai_entidade_idx on public.recursos_lai (entidade_id);
alter table public.recursos_lai enable row level security;
grant select on public.recursos_lai to authenticated;
create policy recursos_lai_le on public.recursos_lai for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral', 'controle_interno')));
create trigger auditar after insert or update on public.recursos_lai for each row execute function app.auditar_sem('texto', 'resposta');

-- Recurso fora dos 10 dias também se registra: a tela avisa e a autoridade decide.
create function public.registrar_recurso_lai(p_pedido uuid, p_ciencia date, p_recebido date, p_texto text, p_autoridade text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_com_papel('gestor_geral', 'controle_interno');
  v_resposta date;
begin
  select (p.respondido_em at time zone 'America/Fortaleza')::date into v_resposta
  from public.pedidos_lai p where p.id = p_pedido and p.entidade_id = v_entidade and p.decisao is not null;
  if v_resposta is null then
    raise exception 'Só há recurso de pedido já respondido.' using errcode = 'P0001';
  end if;
  if p_ciencia is null or p_recebido is null or p_ciencia < v_resposta or p_recebido < p_ciencia or p_recebido > app.hoje() then
    raise exception 'Confira as datas: a ciência vem depois da resposta e antes do recurso.' using errcode = 'P0001';
  end if;
  begin
    insert into public.recursos_lai (entidade_id, pedido_id, ciencia_em, recebido_em, texto, autoridade)
    values (v_entidade, p_pedido, p_ciencia, p_recebido, trim(p_texto), trim(p_autoridade));
  exception
    when unique_violation then raise exception 'Este pedido já tem recurso.' using errcode = 'P0001';
    when check_violation then raise exception 'Escreva o recurso (15 letras ou mais) e a autoridade.' using errcode = 'P0001';
  end;
end
$$;

create function public.decidir_recurso_lai(p_id uuid, p_decisao text, p_resposta text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_com_papel('gestor_geral', 'controle_interno');
begin
  if p_decisao is null or p_decisao not in ('atendido', 'parcial', 'negado') or p_resposta is null or length(trim(p_resposta)) not between 15 and 2000 then
    raise exception 'Escolha a decisão e justifique com pelo menos 15 letras.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.recursos_lai r join public.pedidos_lai p on p.id = r.pedido_id
             where r.id = p_id and r.entidade_id = v_entidade and p.respondido_por = auth.uid()) then
    raise exception 'Quem respondeu ao pedido não pode decidir o recurso.' using errcode = 'P0001';
  end if;
  update public.recursos_lai set decisao = p_decisao, resposta = trim(p_resposta), decidido_em = now(), decidido_por = auth.uid()
  where id = p_id and entidade_id = v_entidade and decisao is null;
  if not found then
    raise exception 'Este recurso já foi decidido.' using errcode = 'P0001';
  end if;
end
$$;
revoke execute on function public.registrar_recurso_lai(uuid, date, date, text, text), public.decidir_recurso_lai(uuid, text, text) from public, anon;
grant execute on function public.registrar_recurso_lai(uuid, date, date, text, text), public.decidir_recurso_lai(uuid, text, text) to authenticated;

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
           'entidade_publico', 'revisoes_score', 'recursos_lai']));
