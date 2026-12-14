-- Etapa 2c: cadastro de usuários pelo administrador. Plano: docs/fases/etapa-2c-usuarios-unidades.md.
-- Prova: supabase/tests/cadastro.test.sql.

-- Código de acesso: sigla da entidade e 4 números. Confere em todas as entidades
-- (duas podem ter a mesma sigla). Nada é apagado, então não se reaproveita.
create function app.gerar_codigo(p_entidade uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_sigla text; v_codigo text;
begin
  select sigla into v_sigla from public.entidades where id = p_entidade;
  for i in 1..50 loop
    v_codigo := v_sigla || '-' || lpad(floor(random() * 10000)::int::text, 4, '0');
    if not exists (select 1 from public.usuarios where codigo_acesso = v_codigo) then
      return v_codigo;
    end if;
  end loop;
  raise exception 'sem código de acesso livre';
end
$$;

-- Pela API, o código é sempre o do banco.
create function app.atribui_codigo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    new.codigo_acesso := app.gerar_codigo(new.entidade_id);
  end if;
  return new;
end
$$;
create trigger usuarios_atribui_codigo before insert on public.usuarios
  for each row execute function app.atribui_codigo();

-- Usuário e perfil numa transação só, com a sessão do administrador (RLS vale).
create function public.criar_usuario(p_id uuid, p_nome text, p_cpf text, p_papel public.papel, p_unidade uuid)
returns text
language plpgsql volatile security invoker set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual(); v_codigo text;
begin
  if v_entidade is null or not app.tem_papel('administrador') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  insert into public.usuarios (id, entidade_id, codigo_acesso, nome, cpf)
  values (p_id, v_entidade, 'AAA-0000', p_nome, p_cpf)
  returning codigo_acesso into v_codigo;
  insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel)
  values (v_entidade, p_id, p_unidade, p_papel);
  return v_codigo;
end
$$;

-- Troca o perfil: desativa os outros vínculos e liga (ou religa) o novo.
create function public.definir_vinculo(p_usuario uuid, p_papel public.papel, p_unidade uuid) returns void
language plpgsql volatile security invoker set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not app.tem_papel('administrador') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.vinculos set ativo = false
  where usuario_id = p_usuario and ativo and (papel <> p_papel or unidade_id is distinct from p_unidade);
  insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel)
  values (v_entidade, p_usuario, p_unidade, p_papel)
  on conflict (usuario_id, unidade_id, papel) do update set ativo = true;
end
$$;

-- Administrador agindo sobre outra pessoa da própria entidade; devolve a entidade.
create function app.conferir_admin_sobre(p_usuario uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if p_usuario = auth.uid() or not app.tem_papel('administrador')
     or not exists (select 1 from public.usuarios u where u.id = p_usuario and u.entidade_id = v_entidade) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return v_entidade;
end
$$;

-- Antes de gravar a senha provisória: exige a troca e derruba as sessões.
create function public.redefinir_acesso(p_usuario uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.conferir_admin_sobre(p_usuario);
begin
  update public.usuarios set troca_senha_obrigatoria = true where id = p_usuario;
  delete from auth.sessions where user_id = p_usuario;
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_tabela, alvo_id)
  values (v_entidade, auth.uid(), 'acesso.redefinido', 'usuarios', p_usuario::text);
end
$$;

-- CPF só por aqui, e cada consulta fica registrada.
create function public.ver_cpf(p_usuario uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.conferir_admin_sobre(p_usuario); v_cpf text;
begin
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_tabela, alvo_id)
  values (v_entidade, auth.uid(), 'cpf.consultado', 'usuarios', p_usuario::text);
  select cpf into v_cpf from public.usuarios where id = p_usuario;
  return v_cpf;
end
$$;

-- Quem já ligou o segundo fator, para a lista de usuários.
create function public.usuarios_com_fator() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select u.id from public.usuarios u
  where u.entidade_id = app.entidade_atual()
    and app.tem_papel('administrador', 'gestor_geral', 'controle_interno')
    and exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified')
$$;

grant execute on function app.gerar_codigo(uuid), app.conferir_admin_sobre(uuid) to authenticated;
revoke execute on function public.criar_usuario(uuid, text, text, public.papel, uuid),
  public.definir_vinculo(uuid, public.papel, uuid), public.redefinir_acesso(uuid), public.ver_cpf(uuid),
  public.usuarios_com_fator() from public, anon;
grant execute on function public.criar_usuario(uuid, text, text, public.papel, uuid),
  public.definir_vinculo(uuid, public.papel, uuid), public.redefinir_acesso(uuid), public.ver_cpf(uuid),
  public.usuarios_com_fator() to authenticated;
