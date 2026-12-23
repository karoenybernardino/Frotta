-- Correções da revisão jurídica, parte C: política de privacidade (LGPD, arts. 9º, 23, I e III, e 41).
-- Compatível com o app anterior: só acrescenta tabelas e funções.

-- Encarregado de dados da entidade. Contato que a lei manda divulgar.
create table public.encarregados (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null unique references public.entidades (id),
  nome text not null check (length(trim(nome)) between 3 and 120),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 120),
  telefone text not null check (length(trim(telefone)) between 8 and 20),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
alter table public.encarregados enable row level security;
grant select on public.encarregados to authenticated;
create policy encarregados_le on public.encarregados for select to authenticated
  using (entidade_id = (select app.entidade_atual()) or (select app.eh_equipe()));
-- A trilha guarda o ato, sem o contato da pessoa.
create trigger auditar after insert or update on public.encarregados for each row execute function app.auditar_sem('nome', 'email', 'telefone');

create function public.salvar_encarregado(p_nome text, p_email text, p_telefone text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('administrador'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  begin
    insert into public.encarregados (entidade_id, nome, email, telefone) values (v_entidade, trim(p_nome), trim(p_email), trim(p_telefone))
    on conflict (entidade_id) do update set nome = excluded.nome, email = excluded.email, telefone = excluded.telefone, criado_por = auth.uid(), criado_em = now();
  exception when check_violation or not_null_violation then
    raise exception 'Confira o nome, o e-mail e o telefone.' using errcode = 'P0001';
  end;
end
$$;
revoke execute on function public.salvar_encarregado(text, text, text) from public, anon;
grant execute on function public.salvar_encarregado(text, text, text) to authenticated;

-- Ciência (não é consentimento): quem viu qual versão, e quando. Não se altera nem se apaga.
create table public.ciencias (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  usuario_id uuid not null,
  tipo text not null check (tipo in ('politica', 'localizacao')),
  versao text not null check (versao ~ '^[0-9]{1,3}\.[0-9]{1,3}$'),
  registrada_em timestamptz not null default now(),
  unique (usuario_id, tipo, versao),
  foreign key (usuario_id, entidade_id) references public.usuarios (id, entidade_id)
);
create index ciencias_entidade_idx on public.ciencias (entidade_id);
alter table public.ciencias enable row level security;
grant select on public.ciencias to authenticated;
create policy ciencias_le on public.ciencias for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (usuario_id = (select auth.uid()) or (select app.tem_papel('administrador', 'controle_interno'))));

create function public.registrar_ciencia(p_tipo text, p_versao text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  insert into public.ciencias (entidade_id, usuario_id, tipo, versao) values (v_entidade, auth.uid(), p_tipo, p_versao)
  on conflict (usuario_id, tipo, versao) do nothing;
end
$$;
revoke execute on function public.registrar_ciencia(text, text) from public, anon;
grant execute on function public.registrar_ciencia(text, text) to authenticated;

-- O que a página pública da entidade mostra. Não depende do Portal da Transparência estar ligado.
create function public.politica_da_entidade(p_cnpj text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nome', e.nome, 'cnpj', e.cnpj,
    'escolar', coalesce((select m.ativo from public.entidade_modulos m where m.entidade_id = e.id and m.modulo = 'escolar_pacientes'), false),
    'encarregado', (select jsonb_build_object('nome', c.nome, 'email', c.email, 'telefone', c.telefone) from public.encarregados c where c.entidade_id = e.id))
  from public.entidades e where e.cnpj = p_cnpj and e.situacao <> 'suspensa'
$$;
revoke execute on function public.politica_da_entidade(text) from public;
grant execute on function public.politica_da_entidade(text) to anon, authenticated;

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
           'encarregados']));
