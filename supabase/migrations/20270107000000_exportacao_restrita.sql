-- Etapa 7a: só quem tem relatório grava exportação na trilha, e só o código dele.
-- Antes, qualquer conta da entidade (posto e oficina também) escrevia texto livre.
create or replace function public.registrar_exportacao(p_relatorio text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('administrador', 'gestor_geral', 'controle_interno',
       'responsavel_transporte', 'fiscal_contrato', 'prefeito'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_relatorio is null or p_relatorio !~ '^[a-z]{2,20}$' then
    raise exception 'Relatório desconhecido.' using errcode = 'P0001';
  end if;
  insert into public.auditoria (entidade_id, usuario_id, acao, alvo_id) values (v_entidade, auth.uid(), 'relatorio.exportado', p_relatorio);
end
$$;
