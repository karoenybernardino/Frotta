-- Etapa 5a: ordem de serviço de manutenção (SIM 995) com as travas no banco.
-- Plano: docs/fases/etapa-5a-ordem-de-servico.md. Prova: supabase/tests/manutencao.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta (tabelas, funções) e a leitura nova do hodômetro;
-- o abastecimento passa a recusar veículo com OS aberta, o que o app anterior já mostra como erro da trava.

-- Cabeçalho da OS: o que é igual para todos os veículos dela (campos 8, 9, 11 a 13 e 16 a 19 da 995).
create table public.ordens_servico (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  numero text not null check (length(numero) between 1 and 10 and numero = trim(numero)),
  data_os date not null,
  exercicio integer not null,
  fornecedor_id uuid not null,
  empenho_numero text not null check (length(empenho_numero) between 1 and 8 and empenho_numero = trim(empenho_numero)),
  empenho_data date not null,
  cpf_responsavel text not null check (app.cpf_valido(cpf_responsavel)),
  nome_responsavel text not null check (length(trim(nome_responsavel)) between 2 and 60),
  situacao text not null default 'aberta' check (situacao in ('aberta', 'concluida', 'cancelada')),
  data_conclusao date,
  cancelado_em timestamptz,
  cancelado_por uuid,
  motivo_cancelamento text check (length(trim(motivo_cancelamento)) between 10 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id),
  -- A segunda cerca do empenho prévio: a primeira é a mensagem da função.
  check (empenho_data <= data_os),
  check ((situacao = 'concluida') = (data_conclusao is not null)),
  check (data_conclusao is null or data_conclusao >= data_os),
  check ((situacao = 'cancelada') = (cancelado_em is not null)),
  check ((cancelado_em is null) = (motivo_cancelamento is null))
);
create unique index ordens_servico_numero on public.ordens_servico (entidade_id, exercicio, numero)
  where situacao <> 'cancelada';
create index ordens_servico_entidade_idx on public.ordens_servico (entidade_id, data_os);
create index ordens_servico_fornecedor_idx on public.ordens_servico (fornecedor_id);

-- Uma linha por veículo: cada uma vira um registro 995 (campos 3 a 7, 10, 14 e 15).
create table public.os_veiculos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  os_id uuid not null,
  veiculo_id uuid not null,
  destinacao_id uuid not null,
  data date not null, -- a data da OS, repetida aqui para as leituras do veículo
  odometro integer not null check (odometro between 0 and 999999),
  valor_total numeric(10, 2) not null check (valor_total > 0),
  descricao text not null check (length(trim(descricao)) between 1 and 255),
  referencia integer not null check (referencia between 202001 and 210012), -- mês da OS
  ja_no_sim boolean not null default false,
  cancelado_em timestamptz,
  cancelado_por uuid,
  motivo_cancelamento text check (length(trim(motivo_cancelamento)) between 10 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  foreign key (os_id, entidade_id) references public.ordens_servico (id, entidade_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (destinacao_id, entidade_id) references public.destinacoes (id, entidade_id),
  check ((cancelado_em is null) = (motivo_cancelamento is null))
);
create unique index os_veiculos_os_veiculo on public.os_veiculos (os_id, veiculo_id) where cancelado_em is null;
create index os_veiculos_veiculo_idx on public.os_veiculos (veiculo_id, data);
create index os_veiculos_entidade_idx on public.os_veiculos (entidade_id, referencia);
create index os_veiculos_destinacao_idx on public.os_veiculos (destinacao_id);

create trigger auditar after insert or update on public.ordens_servico for each row
  execute function app.auditar_sem('cpf_responsavel', 'nome_responsavel');
create trigger auditar after insert or update on public.os_veiculos for each row
  execute function app.auditar_sem();

-- A OS conta como leitura do hodômetro, como o abastecimento.
create or replace function app.ultima_leitura(p_veiculo uuid, p_ate date) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(
    (select v.odometro from public.veiculos v where v.id = p_veiculo),
    (select max(l.odometro) from public.leituras l where l.veiculo_id = p_veiculo and l.data <= p_ate),
    (select max(d.odometro) from public.destinacoes d where d.veiculo_id = p_veiculo and d.data_inclusao <= p_ate),
    (select max(b.odometro) from public.baixas b where b.veiculo_id = p_veiculo and b.data <= p_ate),
    (select max(a.odometro) from public.abastecimentos a
      where a.veiculo_id = p_veiculo and a.data <= p_ate and a.cancelado_em is null),
    (select max(o.odometro) from public.os_veiculos o
      where o.veiculo_id = p_veiculo and o.data <= p_ate and o.cancelado_em is null))
$$;

create or replace function app.menor_leitura_depois(p_veiculo uuid, p_data date) returns integer
language sql stable security definer set search_path = '' as $$
  select least(
    (select min(l.odometro) from public.leituras l where l.veiculo_id = p_veiculo and l.data > p_data),
    (select min(d.odometro) from public.destinacoes d where d.veiculo_id = p_veiculo and d.data_inclusao > p_data),
    (select min(b.odometro) from public.baixas b where b.veiculo_id = p_veiculo and b.data > p_data),
    (select min(a.odometro) from public.abastecimentos a
      where a.veiculo_id = p_veiculo and a.data > p_data and a.cancelado_em is null),
    (select min(o.odometro) from public.os_veiculos o
      where o.veiculo_id = p_veiculo and o.data > p_data and o.cancelado_em is null))
$$;

-- Quem lê a OS: quem lê algum dos veículos dela.
create function app.pode_ver_os(p_os uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ordens_servico o
    where o.id = p_os and o.entidade_id = app.entidade_atual()
      and (app.tem_papel('administrador', 'gestor_geral', 'controle_interno')
           or exists (select 1 from public.os_veiculos l where l.os_id = o.id and app.veiculo_na_minha_unidade(l.veiculo_id)))
  )
$$;
grant execute on function app.pode_ver_os(uuid) to authenticated;

-- Veículo com OS aberta na data (ou concluída depois dela) não abastece: o número da OS, ou null.
create function app.os_aberta_do_veiculo(p_veiculo uuid, p_data date) returns text
language sql stable security definer set search_path = '' as $$
  select o.numero from public.os_veiculos l join public.ordens_servico o on o.id = l.os_id
  where l.veiculo_id = p_veiculo and l.cancelado_em is null and o.data_os <= p_data
    and (o.situacao = 'aberta' or o.data_conclusao > p_data)
  order by o.data_os limit 1
$$;

-- Abastecimento: a mesma função da 4a, com a trava nova da OS aberta (Manual de Fortaleza).
create or replace function app.gravar_abastecimento(
  p_veiculo uuid, p_data date, p_hora time, p_odometro integer, p_combustivel text, p_unidade text,
  p_quantidade numeric, p_preco numeric, p_total numeric, p_pagamento text, p_fornecedor uuid,
  p_cpf text, p_nome text, p_empenho text, p_alertas text[], p_origem text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_v public.veiculos;
  v_destinacao uuid;
  v_tipo_fornecedor text;
  v_os text;
  v_ultima integer;
  v_depois integer;
  v_id uuid;
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('combustivel'), false) then
    raise exception 'módulo desligado' using errcode = '42501';
  end if;
  select * into v_v from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  -- Só o gestor geral lança: o responsável da secretaria não lê fornecedores. Ele entra com a autorização (etapa 8b).
  if v_v.id is null or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  if p_data is null or p_data > (now() at time zone 'America/Fortaleza')::date then
    raise exception 'A data do abastecimento não pode ser depois de hoje.' using errcode = 'P0001';
  end if;

  -- Destinação ativa na data, do mesmo ano (a 994 repete órgão e unidade da 992).
  select d.id into v_destinacao from public.destinacoes d
  where d.veiculo_id = p_veiculo and d.exercicio = extract(year from p_data)
    and d.data_inclusao <= p_data
    and not exists (select 1 from public.baixas b where b.destinacao_id = d.id and b.data < p_data)
  order by d.data_inclusao desc, d.criado_em desc limit 1;
  if v_destinacao is null then
    raise exception 'O veículo não tem destinação ativa nesta data. Lance a destinação, ou a virada do ano, antes.'
      using errcode = 'P0001';
  end if;

  v_os := app.os_aberta_do_veiculo(p_veiculo, p_data);
  if v_os is not null then
    raise exception 'O veículo está em manutenção: a ordem de serviço % está aberta. Conclua a ordem antes de abastecer.', v_os
      using errcode = 'P0001';
  end if;

  if not (case v_v.combustivel
      when 'F' then p_combustivel in ('G', 'E')
      when 'N' then p_combustivel in ('G', 'N')
      when 'T' then p_combustivel in ('E', 'N')
      when 'H' then p_combustivel in ('G', 'E', 'L')
      else p_combustivel = v_v.combustivel end) then
    raise exception 'O combustível é diferente do cadastrado para este veículo.' using errcode = 'P0001';
  end if;

  if p_unidade = '1' and v_v.capacidade_tanque is not null and p_quantidade > v_v.capacidade_tanque then
    raise exception 'Acima da capacidade do tanque (% L).', v_v.capacidade_tanque using errcode = 'P0001';
  end if;

  select tipo into v_tipo_fornecedor from public.fornecedores where id = p_fornecedor and entidade_id = v_entidade;
  if v_tipo_fornecedor is null
     or (p_pagamento = '2' and v_tipo_fornecedor <> 'administradora')
     or (p_pagamento in ('1', '4') and v_tipo_fornecedor <> 'posto')
     or (p_pagamento = '3' and v_tipo_fornecedor not in ('posto', 'administradora')) then
    raise exception 'O fornecedor não serve para esta forma de pagamento. No cartão combustível é a administradora do cartão.'
      using errcode = 'P0001';
  end if;

  if exists (select 1 from public.abastecimentos a
             where a.veiculo_id = p_veiculo and a.data = p_data and a.odometro = p_odometro and a.cancelado_em is null) then
    raise exception 'Já existe abastecimento deste veículo neste dia com este hodômetro.' using errcode = 'P0001';
  end if;
  v_ultima := app.ultima_leitura(p_veiculo, p_data);
  if p_odometro < v_ultima then
    raise exception 'O hodômetro não pode ser menor que a última leitura (% km).', v_ultima using errcode = 'P0001';
  end if;
  v_depois := app.menor_leitura_depois(p_veiculo, p_data);
  if v_depois is not null and p_odometro > v_depois then
    raise exception 'Há leitura mais nova com hodômetro menor (% km). Confira o painel.', v_depois using errcode = 'P0001';
  end if;

  if not app.cpf_valido(p_cpf) then
    raise exception 'O CPF do servidor não é válido.' using errcode = 'P0001';
  end if;

  begin
    insert into public.abastecimentos (entidade_id, veiculo_id, destinacao_id, fornecedor_id, data, hora, odometro,
      combustivel, unidade_medida, quantidade, preco_unitario, valor_total, tipo_pagamento, cpf_responsavel,
      nome_responsavel, empenho, origem, alertas, referencia)
    values (v_entidade, p_veiculo, v_destinacao, p_fornecedor, p_data, p_hora, p_odometro,
      p_combustivel, p_unidade, p_quantidade, p_preco, p_total, p_pagamento, p_cpf,
      p_nome, coalesce(p_empenho, ''), p_origem, coalesce(p_alertas, '{}'), to_char(p_data, 'YYYYMM')::integer)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Já existe abastecimento deste veículo neste dia com este hodômetro.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Escrita da OS. Só as funções públicas abaixo; todas conferem módulo e papel no servidor.
-- ---------------------------------------------------------------------------

-- Acrescenta um veículo a uma OS já lida e travada. Trava a linha do veículo antes de ler o hodômetro:
-- dois lançamentos do mesmo veículo esperam um pelo outro.
create function app.gravar_linha_os(
  p_os public.ordens_servico, p_veiculo uuid, p_odometro integer, p_valor numeric, p_descricao text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := p_os.entidade_id;
  v_destinacao uuid;
  v_ultima integer;
  v_depois integer;
  v_id uuid;
begin
  perform 1 from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
  if not found then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  -- Destinação ativa na data da OS, do mesmo ano (a 995 repete órgão e unidade da 992).
  select d.id into v_destinacao from public.destinacoes d
  where d.veiculo_id = p_veiculo and d.exercicio = p_os.exercicio
    and d.data_inclusao <= p_os.data_os
    and not exists (select 1 from public.baixas b where b.destinacao_id = d.id and b.data < p_os.data_os)
  order by d.data_inclusao desc, d.criado_em desc limit 1;
  if v_destinacao is null then
    raise exception 'O veículo não tem destinação ativa na data da ordem. Lance a destinação, ou a virada do ano, antes.'
      using errcode = 'P0001';
  end if;

  if p_valor is null or p_valor <= 0 or p_valor > 99999999.99 then
    raise exception 'O valor precisa ser maior que zero e caber em R$ 99.999.999,99.' using errcode = 'P0001';
  end if;
  if p_descricao is null or length(trim(p_descricao)) = 0 or length(trim(p_descricao)) > 255 then
    raise exception 'Descreva o serviço em até 255 letras.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.os_veiculos where os_id = p_os.id and veiculo_id = p_veiculo and cancelado_em is null) then
    raise exception 'Este veículo já está nesta ordem.' using errcode = 'P0001';
  end if;

  if p_odometro is null or p_odometro < 0 or p_odometro > 999999 then
    raise exception 'O SIM aceita hodômetro de 0 a 999.999 km.' using errcode = 'P0001';
  end if;
  v_ultima := app.ultima_leitura(p_veiculo, p_os.data_os);
  if p_odometro < v_ultima then
    raise exception 'O hodômetro não pode ser menor que a última leitura (% km).', v_ultima using errcode = 'P0001';
  end if;
  v_depois := app.menor_leitura_depois(p_veiculo, p_os.data_os);
  if v_depois is not null and p_odometro > v_depois then
    raise exception 'Há leitura mais nova com hodômetro menor (% km). Confira o painel.', v_depois using errcode = 'P0001';
  end if;

  begin
    insert into public.os_veiculos (entidade_id, os_id, veiculo_id, destinacao_id, data, odometro, valor_total, descricao, referencia)
    values (v_entidade, p_os.id, p_veiculo, v_destinacao, p_os.data_os, p_odometro, p_valor, trim(p_descricao),
      to_char(p_os.data_os, 'YYYYMM')::integer)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Este veículo já está nesta ordem.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- Abre a OS com o primeiro veículo. Devolve o id da OS.
create function public.abrir_ordem_servico(
  p_numero text, p_data date, p_fornecedor uuid, p_empenho_numero text, p_empenho_data date,
  p_cpf text, p_nome text, p_veiculo uuid, p_odometro integer, p_valor numeric, p_descricao text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_tipo text;
  v_os public.ordens_servico;
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('manutencao'), false)
     or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  p_numero := trim(p_numero);
  p_empenho_numero := trim(p_empenho_numero);
  if p_numero is null or length(p_numero) not between 1 and 10 then
    raise exception 'O número da ordem tem de 1 a 10 caracteres.' using errcode = 'P0001';
  end if;
  if p_empenho_numero is null or length(p_empenho_numero) not between 1 and 8 then
    raise exception 'O número da nota de empenho tem de 1 a 8 caracteres.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data > (now() at time zone 'America/Fortaleza')::date then
    raise exception 'A data da ordem não pode ser depois de hoje.' using errcode = 'P0001';
  end if;
  if p_empenho_data is null or p_empenho_data > p_data then
    raise exception 'O empenho precisa ser anterior à ordem. A nota de empenho tem data depois da ordem de serviço.'
      using errcode = 'P0001';
  end if;
  if not app.cpf_valido(p_cpf) then
    raise exception 'O CPF do responsável não é válido.' using errcode = 'P0001';
  end if;
  if p_nome is null or length(trim(p_nome)) not between 2 and 60 then
    raise exception 'Digite o nome do responsável (2 a 60 letras).' using errcode = 'P0001';
  end if;

  select tipo into v_tipo from public.fornecedores where id = p_fornecedor and entidade_id = v_entidade;
  if v_tipo is distinct from 'oficina' then
    raise exception 'O prestador da ordem precisa ser um fornecedor do tipo oficina.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.ordens_servico
             where entidade_id = v_entidade and exercicio = extract(year from p_data) and numero = p_numero and situacao <> 'cancelada') then
    raise exception 'Já existe uma ordem com este número neste ano.' using errcode = 'P0001';
  end if;

  begin
    insert into public.ordens_servico (entidade_id, numero, data_os, exercicio, fornecedor_id, empenho_numero, empenho_data,
      cpf_responsavel, nome_responsavel)
    values (v_entidade, p_numero, p_data, extract(year from p_data), p_fornecedor, p_empenho_numero, p_empenho_data,
      p_cpf, trim(p_nome))
    returning * into v_os;
  exception when unique_violation then
    raise exception 'Já existe uma ordem com este número neste ano.' using errcode = 'P0001';
  end;
  perform app.gravar_linha_os(v_os, p_veiculo, p_odometro, p_valor, p_descricao);
  return v_os.id;
end
$$;

-- Lê e trava a OS para mexer nela. Só aberta, de quem pode, e que ainda não foi ao SIM.
create function app.os_para_alterar(p_os uuid, p_exige_aberta boolean) returns public.ordens_servico
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.entidade_atual();
  v_os public.ordens_servico;
begin
  if v_entidade is null or not coalesce(app.modulo_ativo('manutencao'), false)
     or not coalesce(app.tem_papel('gestor_geral'), false) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into v_os from public.ordens_servico where id = p_os and entidade_id = v_entidade for update;
  if v_os.id is null then
    raise exception 'ordem não encontrada' using errcode = '42501';
  end if;
  if v_os.situacao = 'cancelada' then
    raise exception 'Esta ordem foi cancelada.' using errcode = 'P0001';
  end if;
  if p_exige_aberta and v_os.situacao <> 'aberta' then
    raise exception 'Esta ordem já foi concluída.' using errcode = 'P0001';
  end if;
  return v_os;
end
$$;

create function public.adicionar_veiculo_os(p_os uuid, p_veiculo uuid, p_odometro integer, p_valor numeric, p_descricao text)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_os public.ordens_servico := app.os_para_alterar(p_os, true);
begin
  if exists (select 1 from public.os_veiculos where os_id = p_os and ja_no_sim) then
    raise exception 'Esta ordem já foi enviada ao SIM. A correção é por requerimento ao TCE.' using errcode = 'P0001';
  end if;
  return app.gravar_linha_os(v_os, p_veiculo, p_odometro, p_valor, p_descricao);
end
$$;

-- Tira um veículo lançado por engano, com motivo. A última linha não sai: cancele a ordem.
create function public.retirar_veiculo_da_os(p_linha uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_l public.os_veiculos;
  v_os public.ordens_servico;
begin
  select * into v_l from public.os_veiculos where id = p_linha and entidade_id = app.entidade_atual();
  if v_l.id is null then
    raise exception 'ordem não encontrada' using errcode = '42501';
  end if;
  v_os := app.os_para_alterar(v_l.os_id, true);
  select * into v_l from public.os_veiculos where id = p_linha;
  if v_l.cancelado_em is not null then
    raise exception 'Este veículo já foi tirado da ordem.' using errcode = 'P0001';
  end if;
  if v_l.ja_no_sim then
    raise exception 'Este veículo já foi enviado ao SIM. A correção é por requerimento ao TCE.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  if (select count(*) from public.os_veiculos where os_id = v_os.id and cancelado_em is null) < 2 then
    raise exception 'Esta é a única linha da ordem. Cancele a ordem inteira.' using errcode = 'P0001';
  end if;
  update public.os_veiculos set cancelado_em = now(), cancelado_por = auth.uid(), motivo_cancelamento = trim(p_motivo)
  where id = p_linha;
end
$$;

create function public.concluir_ordem_servico(p_os uuid, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_os public.ordens_servico := app.os_para_alterar(p_os, true);
begin
  if p_data is null or p_data < v_os.data_os then
    raise exception 'A conclusão não pode ser antes da data da ordem.' using errcode = 'P0001';
  end if;
  if p_data > (now() at time zone 'America/Fortaleza')::date then
    raise exception 'A data da conclusão não pode ser depois de hoje.' using errcode = 'P0001';
  end if;
  update public.ordens_servico set situacao = 'concluida', data_conclusao = p_data where id = p_os;
end
$$;

-- Cancelar não apaga: a ordem e os veículos saem das contas e ficam na trilha. Só antes do SIM.
create function public.cancelar_ordem_servico(p_os uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_os public.ordens_servico := app.os_para_alterar(p_os, false);
begin
  if exists (select 1 from public.os_veiculos where os_id = p_os and ja_no_sim) then
    raise exception 'Esta ordem já foi enviada ao SIM. A correção é por requerimento ao TCE.' using errcode = 'P0001';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.os_veiculos set cancelado_em = now(), cancelado_por = auth.uid(), motivo_cancelamento = trim(p_motivo)
  where os_id = p_os and cancelado_em is null;
  -- A conclusão some junto: a trilha guarda a data (a situação cancelada não tem data de conclusão).
  update public.ordens_servico set situacao = 'cancelada', data_conclusao = null, cancelado_em = now(), cancelado_por = auth.uid(),
    motivo_cancelamento = trim(p_motivo)
  where id = p_os;
end
$$;

revoke execute on function
  public.abrir_ordem_servico(text, date, uuid, text, date, text, text, uuid, integer, numeric, text),
  public.adicionar_veiculo_os(uuid, uuid, integer, numeric, text),
  public.retirar_veiculo_da_os(uuid, text),
  public.concluir_ordem_servico(uuid, date),
  public.cancelar_ordem_servico(uuid, text) from public, anon;
grant execute on function
  public.abrir_ordem_servico(text, date, uuid, text, date, text, text, uuid, integer, numeric, text),
  public.adicionar_veiculo_os(uuid, uuid, integer, numeric, text),
  public.retirar_veiculo_da_os(uuid, text),
  public.concluir_ordem_servico(uuid, date),
  public.cancelar_ordem_servico(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS e GRANT. Sem INSERT, UPDATE nem DELETE: tudo pelas funções.
-- ---------------------------------------------------------------------------
alter table public.ordens_servico enable row level security;
alter table public.os_veiculos enable row level security;
grant select on public.ordens_servico, public.os_veiculos to authenticated;
create policy ordens_servico_le on public.ordens_servico for select to authenticated
  using (entidade_id = (select app.entidade_atual()) and app.pode_ver_os(id));
create policy os_veiculos_le on public.os_veiculos for select to authenticated
  using (entidade_id = (select app.entidade_atual())
         and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.veiculo_na_minha_unidade(veiculo_id)));

-- O gestor geral lê a trilha das ordens, para o histórico.
alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos']));

-- Anexos e documentos da OS: o dono é a ordem. Lê quem lê algum veículo dela; anexa o gestor geral, em ordem não cancelada.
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
    when 'ordem_servico' then app.pode_ver_os(p_dono_id)
  end, false)
$$;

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
    when 'ordem_servico' then app.tem_papel('gestor_geral')
      and exists (select 1 from public.ordens_servico o
                  where o.id = p_dono_id and o.entidade_id = app.entidade_atual() and o.situacao <> 'cancelada')
  end, false)
$$;

-- A ficha do veículo mostra a última leitura, agora com as ordens de serviço.
create or replace view public.veiculos_situacao with (security_invoker = true) as
select v.id, v.entidade_id, v.renavam, v.placa, v.marca, v.modelo, v.vinculacao, v.combustivel, v.tipo_veiculo,
  v.medidor, v.horimetro,
  case
    when d.id is not null then case d.finalidade when '8' then '3' when '9' then '4' else '1' end
    when b.motivo = '1' then '6'
    when b.motivo = '4' then '7'
    when b.motivo = '5' then '5'
    when b.motivo = '6' then '2'
  end as situacao,
  d.finalidade, u.nome as uo_nome, o.nome as orgao_nome, u.unidade_id,
  greatest(v.odometro,
    (select max(l.odometro) from public.leituras l where l.veiculo_id = v.id),
    (select max(x.odometro) from public.destinacoes x where x.veiculo_id = v.id),
    (select max(x.odometro) from public.baixas x where x.veiculo_id = v.id),
    (select max(x.odometro) from public.abastecimentos x where x.veiculo_id = v.id and x.cancelado_em is null),
    (select max(x.odometro) from public.os_veiculos x where x.veiculo_id = v.id and x.cancelado_em is null)) as ultima_leitura
from public.veiculos v
left join lateral (
  select x.* from public.destinacoes x
  where x.veiculo_id = v.id
    and x.exercicio = (select max(y.exercicio) from public.destinacoes y where y.veiculo_id = v.id)
    and not exists (select 1 from public.baixas z where z.destinacao_id = x.id)
  order by x.data_inclusao desc, x.criado_em desc limit 1
) d on true
left join lateral (
  select x.motivo from public.baixas x where x.veiculo_id = v.id order by x.data desc, x.criado_em desc limit 1
) b on true
left join public.unidades_orcamentarias u on u.id = d.uo_id
left join public.orgaos o on o.id = u.orgao_id;
