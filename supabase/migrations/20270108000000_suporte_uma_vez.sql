-- Etapa 7b: a carga achou a trilha passando de 3 segundos. As regras de suporte chamavam a função
-- em toda linha, para qualquer pessoa. Agora quem não é da equipe é descartado uma vez só.
-- shortcut: para a equipe de suporte a função ainda roda por linha; rever se a tela dela ficar lenta.
alter policy unidades_suporte on public.unidades using ((select app.ve_clientes()) and app.suporte_liberado(entidade_id));
alter policy usuarios_suporte on public.usuarios using ((select app.ve_clientes()) and app.suporte_liberado(entidade_id));
alter policy vinculos_suporte on public.vinculos using ((select app.ve_clientes()) and app.suporte_liberado(entidade_id));
alter policy auditoria_suporte on public.auditoria using ((select app.ve_clientes()) and app.suporte_liberado(entidade_id));
