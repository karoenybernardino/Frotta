-- Etapa 6c: consumo por veículo e mês (Início e relatório) e alertas tratados.
-- Plano: docs/fases/etapa-6c-inicio-alertas-relatorios.md. Prova: supabase/tests/inicio_alertas.test.sql.
-- Compatível com o app anterior: só acrescenta uma visão, uma tabela e uma função.

-- Uma linha por veículo e mês (litros). security_invoker: vale o RLS de quem pergunta, linha a linha.
-- litros_rodados tira o primeiro abastecimento do mês: o que ele encheu foi gasto antes da primeira leitura.
create view public.consumo_veiculo_mes with (security_invoker = true) as
select a.entidade_id, a.referencia, a.veiculo_id,
  count(*)::integer as abastecimentos,
  sum(a.quantidade) as litros,
  sum(a.valor_total) as valor,
  min(a.odometro) as km_inicial,
  max(a.odometro) as km_final,
  sum(a.quantidade) - (array_agg(a.quantidade order by a.data, a.odometro, a.criado_em))[1] as litros_rodados
from public.abastecimentos a
where a.cancelado_em is null and a.unidade_medida = '1'
group by a.entidade_id, a.referencia, a.veiculo_id;
grant select on public.consumo_veiculo_mes to authenticated;

-- Valor do mês em qualquer unidade de medida (o gasto do Início não separa litro de m³ nem kWh).
create view public.gasto_veiculo_mes with (security_invoker = true) as
select a.entidade_id, a.referencia, a.veiculo_id, count(*)::integer as abastecimentos, sum(a.valor_total) as valor
from public.abastecimentos a
where a.cancelado_em is null
group by a.entidade_id, a.referencia, a.veiculo_id;
grant select on public.gasto_veiculo_mes to authenticated;

create table public.alertas_tratados (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  chave text not null check (chave ~ '^[a-z0-9_:.-]{5,120}$'),
  justificativa text not null check (length(trim(justificativa)) between 15 and 300),
  tratado_em timestamptz not null default now(),
  tratado_por uuid default auth.uid(),
  unique (entidade_id, chave)
);

create trigger auditar after insert or update on public.alertas_tratados for each row
  execute function app.auditar_sem();

create function public.tratar_alerta(p_chave text, p_justificativa text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_chave is null or p_chave !~ '^[a-z0-9_:.-]{5,120}$' then
    raise exception 'Alerta inválido.' using errcode = 'P0001';
  end if;
  if p_justificativa is null or length(trim(p_justificativa)) < 15 then
    raise exception 'Explique em pelo menos 15 letras o que foi feito.' using errcode = 'P0001';
  end if;
  begin
    insert into public.alertas_tratados (entidade_id, chave, justificativa)
    values (v_entidade, p_chave, trim(p_justificativa))
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'Este alerta já foi tratado.' using errcode = 'P0001';
    when check_violation then
      raise exception 'A justificativa pode ter até 300 letras.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;
revoke execute on function public.tratar_alerta(text, text) from public, anon;
grant execute on function public.tratar_alerta(text, text) to authenticated;

alter table public.alertas_tratados enable row level security;
grant select on public.alertas_tratados to authenticated;
create policy alertas_tratados_le on public.alertas_tratados for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral', 'controle_interno')));

alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos', 'fechamentos', 'pacotes_sim',
           'correcoes_sim', 'alertas_tratados']));
