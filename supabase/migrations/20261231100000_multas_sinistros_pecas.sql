-- Etapa 9b: multas, licenciamento e seguro, sinistros, outras despesas, peças e leilão.
-- Plano: docs/fases/etapa-9b-multas-sinistros-pecas.md. Prova: supabase/tests/multas_pecas.test.sql.
-- As mensagens P0001 vão para a tela: texto simples, sem dado de ninguém.
-- Compatível com o app anterior: só acrescenta; custos_veiculos volta com uma coluna a mais.

-- Só o gestor geral escreve, e só em veículo da entidade. Trava a linha do veículo.
create function app.exigir_gestor(p_modulo public.modulo, p_veiculo uuid default null) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.entidade_atual();
begin
  if v_entidade is null or not coalesce(app.tem_papel('gestor_geral'), false)
     or (p_modulo is not null and not coalesce(app.modulo_ativo(p_modulo), false)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_veiculo is not null then
    perform 1 from public.veiculos where id = p_veiculo and entidade_id = v_entidade for update;
    if not found then
      raise exception 'sem permissão' using errcode = '42501';
    end if;
  end if;
  return v_entidade;
end
$$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table public.multas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  auto text not null check (length(trim(auto)) between 3 and 20),
  data date not null,
  hora time not null,
  local text not null check (length(trim(local)) between 3 and 120),
  codigo_infracao text not null check (length(trim(codigo_infracao)) between 3 and 10),
  descricao text not null check (length(trim(descricao)) between 3 and 120),
  gravidade text not null check (gravidade in ('leve', 'media', 'grave', 'gravissima')),
  pontos integer generated always as (case gravidade when 'leve' then 3 when 'media' then 4 when 'grave' then 5 else 7 end) stored,
  valor numeric(10, 2) not null check (valor > 0),
  orgao text not null check (length(trim(orgao)) between 2 and 60),
  recebida_em date not null,
  indicar_ate date not null,
  condutor_id uuid,
  condutor_por text check (condutor_por in ('uso', 'manual')),
  situacao text not null check (situacao in ('indicar', 'pagar', 'recurso', 'concluida')),
  motivo_recurso text check (length(trim(motivo_recurso)) between 20 and 500),
  pago_em date,
  comprovante text check (length(trim(comprovante)) between 3 and 60),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  unique (entidade_id, auto),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id),
  check (recebida_em >= data),
  check ((condutor_id is null) = (condutor_por is null)),
  check ((pago_em is null) = (comprovante is null)),
  check ((situacao = 'concluida') = (pago_em is not null))
);
create index multas_veiculo_idx on public.multas (veiculo_id, data);
create index multas_entidade_idx on public.multas (entidade_id, data);
create index multas_condutor_idx on public.multas (condutor_id);

create table public.vencimentos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  tipo text not null check (tipo in ('licenciamento', 'seguro')),
  vence_em date not null,
  comprovante text not null check (length(trim(comprovante)) between 3 and 60),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id)
);
create unique index vencimentos_ativo on public.vencimentos (veiculo_id, tipo) where ativo;
create index vencimentos_entidade_idx on public.vencimentos (entidade_id, vence_em) where ativo;

create table public.sinistros (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  ano integer not null,
  numero integer not null,
  tipo text not null check (tipo in ('acidente', 'furto', 'roubo')),
  data date not null,
  local text not null check (length(trim(local)) between 3 and 120),
  condutor_id uuid,
  testemunhas text not null default '' check (length(testemunhas) <= 300),
  boletim text not null check (length(trim(boletim)) between 5 and 40),
  descricao text not null check (length(trim(descricao)) between 20 and 1000),
  seguro_acionado boolean not null,
  encerrado_em date,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  unique (entidade_id, ano, numero),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  foreign key (condutor_id, entidade_id) references public.condutores (id, entidade_id)
);
create index sinistros_veiculo_idx on public.sinistros (veiculo_id);

create table public.sinistro_orcamentos (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  sinistro_id uuid not null,
  oficina text not null check (length(trim(oficina)) between 2 and 60),
  valor numeric(12, 2) not null check (valor > 0),
  data date not null,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (sinistro_id, oficina),
  foreign key (sinistro_id, entidade_id) references public.sinistros (id, entidade_id)
);

create table public.despesas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  tipo text not null check (tipo in ('pedagio', 'estacionamento', 'lavagem', 'outra')),
  data date not null,
  valor numeric(10, 2) not null check (valor > 0),
  fornecedor text not null default '' check (length(fornecedor) <= 60),
  comprovante text not null check (length(trim(comprovante)) between 3 and 60),
  cancelado_em timestamptz,
  motivo_cancelamento text check (length(trim(motivo_cancelamento)) between 10 and 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  check ((cancelado_em is null) = (motivo_cancelamento is null))
);
create index despesas_veiculo_idx on public.despesas (veiculo_id, data);
create index despesas_entidade_idx on public.despesas (entidade_id, data);

create table public.pecas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  nome text not null check (length(trim(nome)) between 2 and 60),
  codigo text not null check (length(trim(codigo)) between 1 and 30),
  categoria text not null check (categoria in ('filtros', 'freios', 'motor', 'eletrica', 'suspensao', 'pneus', 'outros')),
  unidade text not null check (unidade in ('unidade', 'litro', 'jogo', 'metro')),
  minimo numeric(10, 2) not null default 0 check (minimo >= 0),
  marca text not null default '' check (length(marca) <= 40),
  local text not null default '' check (length(local) <= 40),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id)
);
create unique index pecas_codigo on public.pecas (entidade_id, lower(codigo));

create table public.movimentos_peca (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null,
  peca_id uuid not null,
  quantidade numeric(10, 2) not null check (quantidade <> 0), -- entrada positiva, saída negativa
  data date not null,
  valor_unitario numeric(10, 2) check (valor_unitario > 0),
  nota_fiscal text check (length(trim(nota_fiscal)) between 1 and 30),
  fornecedor_id uuid,
  os_id uuid,
  retirado_por text check (length(trim(retirado_por)) between 2 and 60),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  foreign key (peca_id, entidade_id) references public.pecas (id, entidade_id),
  foreign key (fornecedor_id, entidade_id) references public.fornecedores (id, entidade_id),
  foreign key (os_id, entidade_id) references public.ordens_servico (id, entidade_id),
  check (case when quantidade > 0
    then valor_unitario is not null and nota_fiscal is not null and fornecedor_id is not null and os_id is null
    else os_id is not null and retirado_por is not null end)
);
create index movimentos_peca_idx on public.movimentos_peca (peca_id, criado_em);

create table public.processos_baixa (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades (id),
  veiculo_id uuid not null,
  motivo text not null check (motivo in ('inservivel', 'antieconomico')),
  laudo_numero text not null check (length(trim(laudo_numero)) between 1 and 30),
  laudo_data date not null,
  avaliacao_valor numeric(12, 2) check (avaliacao_valor > 0),
  avaliacao_data date,
  edital text check (length(trim(edital)) between 1 and 30),
  leilao_data date,
  arrematante text check (length(trim(arrematante)) between 2 and 80),
  leilao_valor numeric(12, 2) check (leilao_valor > 0),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, entidade_id),
  unique (veiculo_id),
  foreign key (veiculo_id, entidade_id) references public.veiculos (id, entidade_id),
  check ((avaliacao_valor is null) = (avaliacao_data is null)),
  check (leilao_data is null or (avaliacao_valor is not null and edital is not null and arrematante is not null and leilao_valor is not null))
);

create trigger auditar after insert or update on public.multas for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.vencimentos for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.sinistros for each row execute function app.auditar_sem('testemunhas', 'descricao');
create trigger auditar after insert or update on public.sinistro_orcamentos for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.despesas for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.pecas for each row execute function app.auditar_sem();
create trigger auditar after insert or update on public.movimentos_peca for each row execute function app.auditar_sem('retirado_por');
create trigger auditar after insert or update on public.processos_baixa for each row execute function app.auditar_sem('arrematante');

-- ---------------------------------------------------------------------------
-- Multas
-- ---------------------------------------------------------------------------
create function public.registrar_multa(
  p_veiculo uuid, p_auto text, p_data date, p_hora time, p_local text, p_codigo text, p_descricao text,
  p_gravidade text, p_valor numeric, p_orgao text, p_recebida date
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor('multas_sinistros', p_veiculo);
  v_quando timestamptz := (p_data + p_hora) at time zone 'America/Fortaleza';
  v_condutor uuid;
  v_id uuid;
begin
  if p_data is null or p_hora is null or p_data > app.hoje() or p_recebida is null or p_recebida > app.hoje() or p_recebida < p_data then
    raise exception 'Confira as datas: a infração não pode ser futura, e a notificação chega depois dela.' using errcode = 'P0001';
  end if;
  select t.condutor_id into v_condutor from public.viagens t
  where t.veiculo_id = p_veiculo and v_quando between t.saida_em and coalesce(t.retorno_em, now())
  order by t.saida_em desc limit 1;
  begin
    insert into public.multas (entidade_id, veiculo_id, auto, data, hora, local, codigo_infracao, descricao, gravidade, valor,
      orgao, recebida_em, indicar_ate, condutor_id, condutor_por, situacao)
    values (v_entidade, p_veiculo, upper(trim(p_auto)), p_data, p_hora, trim(p_local), trim(p_codigo), trim(p_descricao),
      p_gravidade, p_valor, trim(p_orgao), p_recebida, p_recebida + 30, v_condutor,
      case when v_condutor is not null then 'uso' end, case when v_condutor is null then 'indicar' else 'pagar' end)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Já existe multa com este número de auto.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

-- Um passo por vez: indicar, recorrer ou pagar.
create function public.andar_multa(
  p_id uuid, p_acao text, p_condutor uuid default null, p_motivo text default null,
  p_data date default null, p_comprovante text default null
) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor('multas_sinistros');
  v_m public.multas;
begin
  select * into v_m from public.multas where id = p_id and entidade_id = v_entidade for update;
  if v_m.id is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_acao = 'indicar' and v_m.situacao = 'indicar' then
    if not exists (select 1 from public.condutores c where c.id = p_condutor and c.entidade_id = v_entidade) then
      raise exception 'Escolha o condutor.' using errcode = 'P0001';
    end if;
    update public.multas set condutor_id = p_condutor, condutor_por = 'manual', situacao = 'pagar' where id = p_id;
  elsif p_acao = 'recorrer' and v_m.situacao in ('indicar', 'pagar') then
    if p_motivo is null or length(trim(p_motivo)) < 20 then
      raise exception 'Escreva o motivo do recurso (pelo menos 20 letras).' using errcode = 'P0001';
    end if;
    update public.multas set motivo_recurso = trim(p_motivo), situacao = 'recurso' where id = p_id;
  elsif p_acao = 'pagar' and v_m.situacao <> 'concluida' then
    if p_data is null or p_data > app.hoje() or p_data < v_m.data then
      raise exception 'A data do pagamento fica entre a infração e hoje.' using errcode = 'P0001';
    end if;
    if p_comprovante is null or length(trim(p_comprovante)) < 3 then
      raise exception 'Informe o comprovante.' using errcode = 'P0001';
    end if;
    update public.multas set pago_em = p_data, comprovante = trim(p_comprovante), situacao = 'concluida' where id = p_id;
  else
    raise exception 'Esta multa não está mais nesta etapa.' using errcode = 'P0001';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Licenciamento e seguro: o registro novo encerra o anterior do mesmo tipo.
-- ---------------------------------------------------------------------------
create function public.registrar_vencimento(p_veiculo uuid, p_tipo text, p_vence date, p_comprovante text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor('multas_sinistros', p_veiculo);
  v_atual date;
begin
  select vence_em into v_atual from public.vencimentos where veiculo_id = p_veiculo and tipo = p_tipo and ativo;
  if p_vence is null or p_vence <= coalesce(v_atual, '2000-01-01') then
    raise exception 'O novo vencimento precisa ser depois do atual.' using errcode = 'P0001';
  end if;
  update public.vencimentos set ativo = false where veiculo_id = p_veiculo and tipo = p_tipo and ativo;
  insert into public.vencimentos (entidade_id, veiculo_id, tipo, vence_em, comprovante)
  values (v_entidade, p_veiculo, p_tipo, p_vence, trim(p_comprovante));
end
$$;

-- ---------------------------------------------------------------------------
-- Sinistros
-- ---------------------------------------------------------------------------
create function public.registrar_sinistro(
  p_veiculo uuid, p_tipo text, p_data date, p_local text, p_condutor uuid, p_testemunhas text,
  p_boletim text, p_descricao text, p_seguro boolean
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor('multas_sinistros', p_veiculo);
  v_ano integer;
  v_id uuid;
begin
  if p_data is null or p_data > app.hoje() then
    raise exception 'A data não pode ser futura.' using errcode = 'P0001';
  end if;
  v_ano := extract(year from p_data);
  perform pg_advisory_xact_lock(hashtextextended(v_entidade::text, 9));
  insert into public.sinistros (entidade_id, veiculo_id, ano, numero, tipo, data, local, condutor_id, testemunhas, boletim,
    descricao, seguro_acionado)
  select v_entidade, p_veiculo, v_ano, coalesce(max(s.numero), 0) + 1, p_tipo, p_data, trim(p_local), p_condutor,
    coalesce(trim(p_testemunhas), ''), trim(p_boletim), trim(p_descricao), coalesce(p_seguro, false)
  from public.sinistros s where s.entidade_id = v_entidade and s.ano = v_ano
  returning id into v_id;
  return v_id;
end
$$;

create function public.orcar_sinistro(p_sinistro uuid, p_oficina text, p_valor numeric, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor('multas_sinistros');
  v_s public.sinistros;
begin
  select * into v_s from public.sinistros where id = p_sinistro and entidade_id = v_entidade for update;
  if v_s.id is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_s.encerrado_em is not null then
    raise exception 'Este sinistro já foi encerrado.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.sinistro_orcamentos where sinistro_id = p_sinistro) >= 3 then
    raise exception 'Os três orçamentos já foram registrados.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data < v_s.data or p_data > app.hoje() then
    raise exception 'A data do orçamento fica entre o sinistro e hoje.' using errcode = 'P0001';
  end if;
  begin
    insert into public.sinistro_orcamentos (entidade_id, sinistro_id, oficina, valor, data)
    values (v_entidade, p_sinistro, trim(p_oficina), p_valor, p_data);
  exception when unique_violation then
    raise exception 'Esta oficina já deu um orçamento.' using errcode = 'P0001';
  end;
end
$$;

create function public.encerrar_sinistro(p_sinistro uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_gestor('multas_sinistros');
begin
  if (select count(*) from public.sinistro_orcamentos where sinistro_id = p_sinistro and entidade_id = v_entidade) < 3 then
    raise exception 'O reparo só começa com os três orçamentos.' using errcode = 'P0001';
  end if;
  update public.sinistros set encerrado_em = app.hoje() where id = p_sinistro and entidade_id = v_entidade and encerrado_em is null;
end
$$;

-- ---------------------------------------------------------------------------
-- Outras despesas
-- ---------------------------------------------------------------------------
create function public.lancar_despesa(
  p_veiculo uuid, p_tipo text, p_data date, p_valor numeric, p_fornecedor text, p_comprovante text
) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_gestor(null, p_veiculo);
begin
  if p_data is null or p_data > app.hoje() then
    raise exception 'A data não pode ser futura.' using errcode = 'P0001';
  end if;
  insert into public.despesas (entidade_id, veiculo_id, tipo, data, valor, fornecedor, comprovante)
  values (v_entidade, p_veiculo, p_tipo, p_data, p_valor, coalesce(trim(p_fornecedor), ''), trim(p_comprovante));
end
$$;

create function public.cancelar_despesa(p_id uuid, p_motivo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_gestor(null);
begin
  if p_motivo is null or length(trim(p_motivo)) < 10 then
    raise exception 'Explique o motivo (pelo menos 10 letras).' using errcode = 'P0001';
  end if;
  update public.despesas set cancelado_em = now(), motivo_cancelamento = trim(p_motivo)
  where id = p_id and entidade_id = v_entidade and cancelado_em is null;
end
$$;

-- ---------------------------------------------------------------------------
-- Estoque de peças
-- ---------------------------------------------------------------------------
create function public.salvar_peca(
  p_nome text, p_codigo text, p_categoria text, p_unidade text, p_minimo numeric, p_marca text, p_local text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor('manutencao');
  v_id uuid;
begin
  begin
    insert into public.pecas (entidade_id, nome, codigo, categoria, unidade, minimo, marca, local)
    values (v_entidade, trim(p_nome), trim(p_codigo), p_categoria, p_unidade, coalesce(p_minimo, 0),
      coalesce(trim(p_marca), ''), coalesce(trim(p_local), ''))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Já existe peça com este código.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

create function public.entrar_peca(
  p_peca uuid, p_quantidade numeric, p_valor numeric, p_nota text, p_fornecedor uuid, p_data date
) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_entidade uuid := app.exigir_gestor('manutencao');
begin
  perform 1 from public.pecas where id = p_peca and entidade_id = v_entidade for update;
  if not found then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'Informe um número maior que zero.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data > app.hoje() then
    raise exception 'A data não pode ser futura.' using errcode = 'P0001';
  end if;
  insert into public.movimentos_peca (entidade_id, peca_id, quantidade, data, valor_unitario, nota_fiscal, fornecedor_id)
  values (v_entidade, p_peca, p_quantidade, p_data, p_valor, trim(p_nota), p_fornecedor);
end
$$;

create function public.sair_peca(p_peca uuid, p_quantidade numeric, p_os uuid, p_retirado text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor('manutencao');
  v_saldo numeric;
begin
  -- A trava da peça faz duas saídas ao mesmo tempo esperarem uma pela outra.
  perform 1 from public.pecas where id = p_peca and entidade_id = v_entidade for update;
  if not found then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if not exists (select 1 from public.ordens_servico o where o.id = p_os and o.entidade_id = v_entidade and o.situacao <> 'cancelada') then
    raise exception 'Escolha a ordem de serviço.' using errcode = 'P0001';
  end if;
  select coalesce(sum(quantidade), 0) into v_saldo from public.movimentos_peca where peca_id = p_peca;
  if p_quantidade is null or p_quantidade <= 0 or p_quantidade > v_saldo then
    raise exception 'A quantidade precisa ser maior que zero e até o saldo (%).', v_saldo using errcode = 'P0001';
  end if;
  insert into public.movimentos_peca (entidade_id, peca_id, quantidade, data, os_id, retirado_por)
  values (v_entidade, p_peca, -p_quantidade, app.hoje(), p_os, trim(p_retirado));
end
$$;

-- security invoker: o RLS de pecas e movimentos vale.
create function public.saldos_pecas()
returns table (id uuid, nome text, codigo text, categoria text, unidade text, minimo numeric, local text, saldo numeric)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.nome, p.codigo, p.categoria, p.unidade, p.minimo, p.local, coalesce(sum(m.quantidade), 0)
  from public.pecas p left join public.movimentos_peca m on m.peca_id = p.id
  group by p.id order by p.nome
$$;

-- ---------------------------------------------------------------------------
-- Baixa do patrimônio e leilão: cada etapa exige o anexo da anterior.
-- ---------------------------------------------------------------------------
create function public.abrir_processo_baixa(p_veiculo uuid, p_motivo text, p_laudo text, p_data date) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor(null, p_veiculo);
  v_id uuid;
begin
  if not exists (select 1 from public.veiculos where id = p_veiculo and vinculacao = 'P') then
    raise exception 'Só veículo próprio vai a leilão.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data > app.hoje() then
    raise exception 'A data não pode ser futura.' using errcode = 'P0001';
  end if;
  begin
    insert into public.processos_baixa (entidade_id, veiculo_id, motivo, laudo_numero, laudo_data)
    values (v_entidade, p_veiculo, p_motivo, trim(p_laudo), p_data)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Este veículo já tem processo de baixa.' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

create function app.processo_para_andar(p_id uuid, p_anexo text) returns public.processos_baixa
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_entidade uuid := app.exigir_gestor(null);
  v_p public.processos_baixa;
begin
  select * into v_p from public.processos_baixa where id = p_id and entidade_id = v_entidade for update;
  if v_p.id is null then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if not exists (select 1 from public.anexos a where a.entidade_id = v_entidade and a.dono_tipo = 'processo_baixa'
                 and a.dono_id = p_id and a.categoria = p_anexo and a.removido_em is null) then
    raise exception 'Anexe o documento da etapa anterior antes de continuar.' using errcode = 'P0001';
  end if;
  return v_p;
end
$$;

create function public.avaliar_processo(p_id uuid, p_valor numeric, p_data date) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_p public.processos_baixa := app.processo_para_andar(p_id, 'laudo');
begin
  if v_p.avaliacao_valor is not null then
    raise exception 'A avaliação já foi registrada.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data < v_p.laudo_data or p_data > app.hoje() then
    raise exception 'A data da avaliação fica entre o laudo e hoje.' using errcode = 'P0001';
  end if;
  update public.processos_baixa set avaliacao_valor = p_valor, avaliacao_data = p_data where id = p_id;
end
$$;

create function public.leiloar_processo(p_id uuid, p_edital text, p_data date, p_arrematante text, p_valor numeric) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_p public.processos_baixa := app.processo_para_andar(p_id, 'avaliacao');
begin
  if v_p.avaliacao_valor is null then
    raise exception 'Registre a avaliação antes do leilão.' using errcode = 'P0001';
  end if;
  if v_p.leilao_data is not null then
    raise exception 'O leilão já foi registrado.' using errcode = 'P0001';
  end if;
  if p_data is null or p_data < v_p.avaliacao_data or p_data > app.hoje() then
    raise exception 'A data do leilão fica entre a avaliação e hoje.' using errcode = 'P0001';
  end if;
  update public.processos_baixa set edital = trim(p_edital), leilao_data = p_data, arrematante = trim(p_arrematante),
    leilao_valor = p_valor where id = p_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Custo por veículo: mesma função da 9a, com a coluna das outras despesas.
-- ---------------------------------------------------------------------------
alter function public.custos_veiculos(date, date) rename to custos_veiculos_9a;
alter function public.custos_veiculos_9a(date, date) set schema app;
revoke execute on function app.custos_veiculos_9a(date, date) from authenticated;

create function public.custos_veiculos(p_de date, p_ate date)
returns table (veiculo_id uuid, placa text, marca text, modelo text, secretaria text, situacao text, vinculacao text,
  combustivel numeric, manutencao numeric, locacao numeric, km integer, ultimo_uso date, manutencao_ano numeric,
  valor_mercado numeric, despesas numeric)
language sql stable security definer set search_path = '' as $$
  -- A função de dentro confere o papel e o período.
  select c.*, coalesce((select sum(d.valor) from public.despesas d
    where d.veiculo_id = c.veiculo_id and d.cancelado_em is null and d.data between p_de and p_ate), 0)
  from app.custos_veiculos_9a(p_de, p_ate) c
$$;

-- ---------------------------------------------------------------------------
-- Anexos dos donos novos
-- ---------------------------------------------------------------------------
create function app.anexo_ve_multa(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.multas m where m.id = p_id and m.entidade_id = app.entidade_atual()
    and (app.tem_papel('administrador', 'gestor_geral', 'controle_interno') or app.pode_mexer_veiculo(m.veiculo_id)))
$$;
create function app.anexo_pode_multa(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.multas m where m.id = p_id and m.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('gestor_geral'), false)
$$;
create function app.anexo_ve_sinistro(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sinistros s where s.id = p_id and s.entidade_id = app.entidade_atual()
    and (app.tem_papel('administrador', 'gestor_geral', 'controle_interno') or app.pode_mexer_veiculo(s.veiculo_id)))
$$;
create function app.anexo_pode_sinistro(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sinistros s where s.id = p_id and s.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('gestor_geral'), false)
$$;
create function app.anexo_ve_processo_baixa(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.processos_baixa p where p.id = p_id and p.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('administrador', 'gestor_geral', 'controle_interno'), false)
$$;
create function app.anexo_pode_processo_baixa(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.processos_baixa p where p.id = p_id and p.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('gestor_geral'), false)
$$;
create function app.anexo_ve_peca(p_id uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pecas p where p.id = p_id and p.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato'), false)
$$;
create function app.anexo_pode_peca(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pecas p where p.id = p_id and p.entidade_id = app.entidade_atual())
    and coalesce(app.tem_papel('gestor_geral'), false)
$$;

-- ---------------------------------------------------------------------------
-- RLS e GRANT. Sem INSERT, UPDATE nem DELETE: tudo pelas funções.
-- ---------------------------------------------------------------------------
revoke execute on function
  public.registrar_multa(uuid, text, date, time, text, text, text, text, numeric, text, date),
  public.andar_multa(uuid, text, uuid, text, date, text),
  public.registrar_vencimento(uuid, text, date, text),
  public.registrar_sinistro(uuid, text, date, text, uuid, text, text, text, boolean),
  public.orcar_sinistro(uuid, text, numeric, date), public.encerrar_sinistro(uuid),
  public.lancar_despesa(uuid, text, date, numeric, text, text), public.cancelar_despesa(uuid, text),
  public.salvar_peca(text, text, text, text, numeric, text, text),
  public.entrar_peca(uuid, numeric, numeric, text, uuid, date), public.sair_peca(uuid, numeric, uuid, text),
  public.saldos_pecas(),
  public.abrir_processo_baixa(uuid, text, text, date), public.avaliar_processo(uuid, numeric, date),
  public.leiloar_processo(uuid, text, date, text, numeric),
  public.custos_veiculos(date, date) from public, anon;
grant execute on function
  public.registrar_multa(uuid, text, date, time, text, text, text, text, numeric, text, date),
  public.andar_multa(uuid, text, uuid, text, date, text),
  public.registrar_vencimento(uuid, text, date, text),
  public.registrar_sinistro(uuid, text, date, text, uuid, text, text, text, boolean),
  public.orcar_sinistro(uuid, text, numeric, date), public.encerrar_sinistro(uuid),
  public.lancar_despesa(uuid, text, date, numeric, text, text), public.cancelar_despesa(uuid, text),
  public.salvar_peca(text, text, text, text, numeric, text, text),
  public.entrar_peca(uuid, numeric, numeric, text, uuid, date), public.sair_peca(uuid, numeric, uuid, text),
  public.saldos_pecas(),
  public.abrir_processo_baixa(uuid, text, text, date), public.avaliar_processo(uuid, numeric, date),
  public.leiloar_processo(uuid, text, date, text, numeric),
  public.custos_veiculos(date, date) to authenticated;

alter table public.multas enable row level security;
alter table public.vencimentos enable row level security;
alter table public.sinistros enable row level security;
alter table public.sinistro_orcamentos enable row level security;
alter table public.despesas enable row level security;
alter table public.pecas enable row level security;
alter table public.movimentos_peca enable row level security;
alter table public.processos_baixa enable row level security;
grant select on public.multas, public.vencimentos, public.sinistros, public.sinistro_orcamentos, public.despesas,
  public.pecas, public.movimentos_peca, public.processos_baixa to authenticated;

create policy multas_le on public.multas for select to authenticated using (entidade_id = (select app.entidade_atual())
  and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.pode_mexer_veiculo(veiculo_id)));
create policy vencimentos_le on public.vencimentos for select to authenticated using (entidade_id = (select app.entidade_atual())
  and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.pode_mexer_veiculo(veiculo_id)));
create policy sinistros_le on public.sinistros for select to authenticated using (entidade_id = (select app.entidade_atual())
  and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.pode_mexer_veiculo(veiculo_id)));
create policy orcamentos_le on public.sinistro_orcamentos for select to authenticated using (entidade_id = (select app.entidade_atual())
  and exists (select 1 from public.sinistros s where s.id = sinistro_id));
create policy despesas_le on public.despesas for select to authenticated using (entidade_id = (select app.entidade_atual())
  and ((select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')) or app.pode_mexer_veiculo(veiculo_id)));
create policy pecas_le on public.pecas for select to authenticated using (entidade_id = (select app.entidade_atual())
  and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')));
create policy movimentos_peca_le on public.movimentos_peca for select to authenticated using (entidade_id = (select app.entidade_atual())
  and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno', 'fiscal_contrato')));
create policy processos_le on public.processos_baixa for select to authenticated using (entidade_id = (select app.entidade_atual())
  and (select app.tem_papel('administrador', 'gestor_geral', 'controle_interno')));

alter policy auditoria_frota on public.auditoria
  using (entidade_id = (select app.entidade_atual()) and (select app.tem_papel('gestor_geral'))
         and alvo_tabela = any (array['orgaos', 'unidades_orcamentarias', 'fornecedores', 'contratos', 'aditivos',
           'regras_alerta', 'veiculos', 'leituras', 'destinacoes', 'baixas', 'locacoes', 'cessoes', 'anexos', 'documentos',
           'abastecimentos', 'mapeamentos_cartao', 'ordens_servico', 'os_veiculos', 'fechamentos', 'pacotes_sim', 'correcoes_sim',
           'alertas_tratados',
           'condutores', 'transferencias', 'solicitacoes', 'agendamentos', 'viagens',
           'pedidos', 'pedido_movimentos', 'assinaturas',
           'chamados', 'chamado_mensagens', 'comunicado_leituras',
           -- 8b
           'acessos_fornecedor', 'entidade_regras', 'requisicoes', 'cotas', 'notas_posto', 'pedidos_servico', 'cotacoes_servico',
           -- 8d
           'planos_preventivos', 'pneus', 'substituicoes', 'tanques', 'movimentos_tanque',
           -- 8c
           'ocorrencias',
           -- 8h
           'presencas_posto', 'portal_decisoes', 'decisoes_destino'
           -- 9b
           ,'multas', 'vencimentos', 'sinistros', 'sinistro_orcamentos', 'despesas', 'pecas', 'movimentos_peca', 'processos_baixa']));
