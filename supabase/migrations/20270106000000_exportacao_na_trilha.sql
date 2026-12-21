-- Etapa 9e: todo relatório baixado fica na trilha (RF12: quem exportou).
create function public.registrar_exportacao(p_relatorio text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_id) values (v_entidade, auth.uid(), 'relatorio.exportado', left(p_relatorio, 64));
end
$$;
revoke execute on function public.registrar_exportacao(text) from public, anon;
grant execute on function public.registrar_exportacao(text) to authenticated;
