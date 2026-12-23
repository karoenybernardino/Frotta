-- Fiscal do contrato pode ser cadastrado sem unidade: aí lê os lançamentos da entidade toda.
-- Com unidade, continua vendo só a dela. Só leitura: as funções que gravam não mudam.
alter table public.vinculos drop constraint vinculos_papel_sem_unidade;
alter table public.vinculos add constraint vinculos_papel_sem_unidade
  check (unidade_id is not null or papel in ('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato', 'posto', 'oficina', 'prefeito'));

create function app.fiscal_geral() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vinculos v
    where v.usuario_id = auth.uid() and v.ativo and v.papel = 'fiscal_contrato' and v.unidade_id is null
      and v.entidade_id = app.entidade_atual()
  )
$$;
revoke execute on function app.fiscal_geral() from public, anon;
grant execute on function app.fiscal_geral() to authenticated;

create policy veiculos_le_fiscal on public.veiculos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.fiscal_geral()));
create policy leituras_le_fiscal on public.leituras for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.fiscal_geral()));
create policy destinacoes_le_fiscal on public.destinacoes for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.fiscal_geral()));
create policy baixas_le_fiscal on public.baixas for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.fiscal_geral()));
create policy abastecimentos_le_fiscal on public.abastecimentos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.fiscal_geral()));
create policy ordens_servico_le_fiscal on public.ordens_servico for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.fiscal_geral()));
create policy os_veiculos_le_fiscal on public.os_veiculos for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.fiscal_geral()));
create policy requisicoes_le_fiscal on public.requisicoes for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.fiscal_geral()));
