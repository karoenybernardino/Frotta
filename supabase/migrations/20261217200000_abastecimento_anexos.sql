-- Etapa 4b: anexos do abastecimento (dono "abastecimento") e as provas de cada lançamento.
-- Plano: docs/fases/etapa-4b-anexos-selo.md. Prova: supabase/tests/abastecimento_anexos.test.sql.
-- Só acrescenta: um tipo de dono e uma visão. Compatível com o app anterior.

create or replace function app.pode_ver_anexo(p_dono_tipo text, p_dono_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual()
      and (p_categoria in ('brasao', 'cabecalho', 'rodape') or app.tem_papel('administrador', 'controle_interno'))
    when 'fornecedor' then app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')
      and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
    when 'veiculo' then app.pode_ver_veiculo(p_dono_id)
    when 'locacao' then exists (select 1 from public.locacoes l where l.id = p_dono_id and app.pode_ver_veiculo(l.veiculo_id))
    when 'cessao' then exists (select 1 from public.cessoes c where c.id = p_dono_id and app.pode_ver_veiculo(c.veiculo_id))
    when 'destinacao' then exists (select 1 from public.destinacoes d where d.id = p_dono_id and app.pode_ver_veiculo(d.veiculo_id))
    when 'baixa' then exists (select 1 from public.baixas b where b.id = p_dono_id and app.pode_ver_veiculo(b.veiculo_id))
    when 'abastecimento' then exists (select 1 from public.abastecimentos a where a.id = p_dono_id and app.pode_ver_veiculo(a.veiculo_id))
  end, false)
$$;

-- Anexa o gestor geral, e só a lançamento que não foi cancelado.
create or replace function app.pode_anexar(p_dono_tipo text, p_dono_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_dono_tipo
    when 'entidade' then p_dono_id = app.entidade_atual() and app.tem_papel('administrador')
    when 'fornecedor' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.fornecedores f where f.id = p_dono_id and f.entidade_id = app.entidade_atual())
    when 'veiculo' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.veiculos v where v.id = p_dono_id and v.entidade_id = app.entidade_atual())
    when 'locacao' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.locacoes l where l.id = p_dono_id and l.entidade_id = app.entidade_atual())
    when 'cessao' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.cessoes c where c.id = p_dono_id and c.entidade_id = app.entidade_atual())
    when 'destinacao' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.destinacoes d where d.id = p_dono_id and d.entidade_id = app.entidade_atual())
    when 'baixa' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.baixas b where b.id = p_dono_id and b.entidade_id = app.entidade_atual())
    when 'abastecimento' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.abastecimentos a
                  where a.id = p_dono_id and a.entidade_id = app.entidade_atual() and a.cancelado_em is null)
  end, false)
$$;

-- As provas de cada lançamento: as categorias dos anexos que não foram removidos.
-- security_invoker: vale o RLS de quem consulta, nos dois lados.
create view public.abastecimento_provas with (security_invoker = true) as
select a.id, a.entidade_id, a.referencia,
  coalesce(array_agg(distinct x.categoria) filter (where x.id is not null), '{}') as provas
from public.abastecimentos a
left join public.anexos x on x.entidade_id = a.entidade_id and x.dono_tipo = 'abastecimento' and x.dono_id = a.id
  and x.removido_em is null
group by a.id, a.entidade_id, a.referencia;
grant select on public.abastecimento_provas to authenticated;
