-- Etapa 2b: tentativas de login e registro de sessão. Plano: docs/fases/etapa-2b-login.md.
-- Prova: supabase/tests/login.test.sql.

-- Guarda o HMAC do código, nunca o código.
create table public.tentativas_login (
  id bigint generated always as identity primary key,
  codigo_hash text not null check (codigo_hash ~ '^[0-9a-f]{64}$'),
  ip inet,
  sucesso boolean not null default false,
  criado_em timestamptz not null default now()
);
create index tentativas_codigo_idx on public.tentativas_login (codigo_hash, criado_em);
create index tentativas_ip_idx on public.tentativas_login (ip, criado_em);
create index tentativas_criado_idx on public.tentativas_login (criado_em);
alter table public.tentativas_login enable row level security;

-- Confere o limite e já grava a tentativa como falha, num passo só: pedidos
-- paralelos fazem fila. Devolve nulo quando está travado. 5 por código ou 20
-- por IP em 15 minutos.
create function public.iniciar_tentativa_login(p_codigo_hash text, p_ip inet) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare v_id bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_codigo_hash, 0));
  if p_ip is not null then
    perform pg_advisory_xact_lock(hashtextextended(host(p_ip), 1));
  end if;
  delete from public.tentativas_login where criado_em < now() - interval '1 day';
  if (select count(*) from public.tentativas_login t
        where t.codigo_hash = p_codigo_hash and not t.sucesso
          and t.criado_em > now() - interval '15 minutes') >= 5
     or (select count(*) from public.tentativas_login t
        where t.ip = p_ip and not t.sucesso
          and t.criado_em > now() - interval '15 minutes') >= 20
  then
    return null;
  end if;
  insert into public.tentativas_login (codigo_hash, ip) values (p_codigo_hash, p_ip)
  returning id into v_id;
  return v_id;
end
$$;

create function public.concluir_tentativa_login(p_id bigint) returns void
language sql volatile security definer set search_path = '' as $$
  update public.tentativas_login set sucesso = true where id = p_id
$$;

-- Eventos de sessão da própria pessoa (lista fechada). Quem e de qual entidade
-- vêm do banco; o IP é informado pelo servidor do app.
create function public.registrar_sessao(p_acao text, p_ip inet default null, p_aparelho text default null)
returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.auditoria (entidade_id, usuario_id, acao, ip, aparelho)
  select (select u.entidade_id from public.usuarios u where u.id = auth.uid()),
         auth.uid(), p_acao, p_ip, left(p_aparelho, 300)
  where app.sessao_valida()
    and p_acao in ('sessao.entrada', 'sessao.saida', 'sessao.inatividade', 'mfa.ativado', 'senha.trocada')
$$;

-- Falha de login: não há sessão, quem registra é o servidor.
create function public.registrar_falha_login(p_entidade uuid, p_ip inet, p_aparelho text default null)
returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.auditoria (entidade_id, acao, ip, aparelho)
  values (p_entidade, 'login.falha', p_ip, left(p_aparelho, 300))
$$;

revoke execute on function public.iniciar_tentativa_login(text, inet), public.concluir_tentativa_login(bigint),
  public.registrar_falha_login(uuid, inet, text), public.registrar_sessao(text, inet, text)
  from public, anon, authenticated;
grant execute on function public.iniciar_tentativa_login(text, inet), public.concluir_tentativa_login(bigint),
  public.registrar_falha_login(uuid, inet, text) to service_role;
grant execute on function public.registrar_sessao(text, inet, text) to authenticated;

-- service_role: só no servidor (login, troca de senha e, na 2d, cadastro). Sem DELETE.
grant select, insert, update on public.municipios, public.entidades, public.unidades, public.usuarios,
  public.vinculos, public.equipe, public.entidade_modulos to service_role;
