-- App do motorista: as requisições em aberto do veículo que está com ele (viagem em curso ou reserva de hoje),
-- para mostrar o QR no posto. Só acrescenta uma função; a tabela continua sem acesso direto do motorista.
create function public.minhas_requisicoes() returns table (codigo text, veiculo text, posto text, combustivel text, litros_max numeric, valida_ate timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.codigo, r.veiculo_resumo, f.nome, r.combustivel, r.litros_max, r.valida_ate
  from public.requisicoes r
  join public.fornecedores f on f.id = r.fornecedor_id and f.entidade_id = r.entidade_id
  where r.entidade_id = app.entidade_atual() and r.situacao = 'emitida' and r.valida_ate >= now()
    and r.veiculo_id in (
      select v.veiculo_id from public.viagens v
      where v.entidade_id = r.entidade_id and v.condutor_id = app.meu_condutor() and v.retorno_em is null
      union
      select a.veiculo_id from public.agendamentos a
      where a.entidade_id = r.entidade_id and a.condutor_id = app.meu_condutor() and a.situacao = 'ativa'
        and a.fim >= now() and a.inicio < now() + interval '1 day')
  order by r.valida_ate
$$;
revoke execute on function public.minhas_requisicoes() from public, anon, authenticated;
grant execute on function public.minhas_requisicoes() to authenticated;
