-- Excluir condutor e processo de baixa. Nada é apagado: a linha sai das telas e fica na trilha.
-- Só o servidor chama, depois de conferir a senha de quem pede.
alter table public.condutores add column excluido_em timestamptz, add column excluido_por uuid;
alter table public.processos_baixa add column excluido_em timestamptz, add column excluido_por uuid;
grant select (excluido_em) on public.condutores to authenticated;

-- O CPF, a matrícula e o veículo voltam a ficar livres depois da exclusão.
alter table public.condutores drop constraint condutores_entidade_id_cpf_key, drop constraint condutores_entidade_id_matricula_key;
create unique index condutores_cpf_unico on public.condutores (entidade_id, cpf) where excluido_em is null;
create unique index condutores_matricula_unica on public.condutores (entidade_id, matricula) where excluido_em is null;
alter table public.processos_baixa drop constraint processos_baixa_veiculo_id_key;
create unique index processos_veiculo_unico on public.processos_baixa (veiculo_id) where excluido_em is null;

create function app.excluido_nao_muda() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.excluido_em is not null then
    raise exception 'Este registro foi excluído e não muda mais.' using errcode = 'P0001';
  end if;
  return new;
end
$$;
create trigger excluido_nao_muda before update on public.condutores for each row execute function app.excluido_nao_muda();
create trigger excluido_nao_muda before update on public.processos_baixa for each row execute function app.excluido_nao_muda();

alter policy processos_le on public.processos_baixa using (entidade_id = (select app.entidade_atual()) and excluido_em is null
  and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')));

-- Gestor geral ativo da entidade do registro. A trilha grava o nome dele.
create function app.exigir_gestor_de(p_usuario uuid, p_entidade uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_entidade is null or not exists (select 1 from public.vinculos v join public.usuarios u on u.id = v.usuario_id
      where v.usuario_id = p_usuario and v.entidade_id = p_entidade and v.papel = 'gestor_geral' and v.ativo and u.ativo) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
end
$$;

create function public.excluir_condutor(p_usuario uuid, p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_c public.condutores;
begin
  select * into v_c from public.condutores where id = p_id and excluido_em is null for update;
  perform app.exigir_gestor_de(p_usuario, v_c.entidade_id);
  if exists (select 1 from public.viagens v where v.condutor_id = p_id and v.retorno_em is null) then
    raise exception 'O condutor está em viagem. Registre a entrada do veículo antes.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.agendamentos a where a.condutor_id = p_id and a.situacao = 'ativa' and a.fim >= now()) then
    raise exception 'O condutor tem reserva marcada. Cancele a reserva antes.' using errcode = 'P0001';
  end if;
  update public.condutores set ativo = false, usuario_id = null, excluido_em = now(), excluido_por = p_usuario where id = p_id;
end
$$;

create function public.excluir_processo_baixa(p_usuario uuid, p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_p public.processos_baixa;
begin
  select * into v_p from public.processos_baixa where id = p_id and excluido_em is null for update;
  perform app.exigir_gestor_de(p_usuario, v_p.entidade_id);
  if v_p.leilao_data is not null then
    raise exception 'O leilão já foi feito. Este processo não pode ser excluído.' using errcode = 'P0001';
  end if;
  update public.processos_baixa set excluido_em = now(), excluido_por = p_usuario where id = p_id;
end
$$;

create function public.editar_processo(p_id uuid, p_motivo text, p_laudo text, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_gestor(null); v_p public.processos_baixa;
begin
  select * into v_p from public.processos_baixa
  where id = p_id and entidade_id = v_entidade and excluido_em is null for update;
  if v_p.id is null then raise exception 'sem permissão' using errcode = '42501'; end if;
  if v_p.leilao_data is not null then
    raise exception 'O leilão já foi feito. Este processo não muda mais.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data > app.hoje() or p_data > coalesce(v_p.avaliacao_data, p_data) then
    raise exception 'A data do laudo não pode ser futura nem depois da avaliação.' using errcode = 'P0001';
  end if;
  update public.processos_baixa set motivo = p_motivo, laudo_numero = trim(p_laudo), laudo_data = p_data where id = p_id;
end
$$;

revoke execute on function app.exigir_gestor_de(uuid, uuid), public.excluir_condutor(uuid, uuid),
  public.excluir_processo_baixa(uuid, uuid), public.editar_processo(uuid, text, text, date)
  from public, anon, authenticated;
grant execute on function public.editar_processo(uuid, text, text, date) to authenticated;
grant execute on function public.excluir_condutor(uuid, uuid), public.excluir_processo_baixa(uuid, uuid) to service_role;
