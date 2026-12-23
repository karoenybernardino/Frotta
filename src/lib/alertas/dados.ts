import "server-only";
import { comparar, porcento, type LinhaPreco } from "@/lib/anp/anp";
import { br, um } from "@/lib/frota/comum";
import { decimal2 } from "@/lib/painel/painel";
import { custosVeiculos } from "@/lib/gestao/dados";
import { antieconomico, DIAS_REMANEJAR, diasParado, naFrota } from "@/lib/gestao/gestao";
import { codigoSinistro, inservivel } from "@/lib/ocorrencias/ocorrencias";
import { situacaoPlano, type LinhaPlano } from "@/lib/preventivo/preventivo";
import type { clienteSessao } from "@/lib/supabase/servidor";
import { DIAS_CNH, DIAS_OS, DIAS_VENCIMENTO, montarAlertas, somarDias, type Alerta } from "./alertas";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
export type AlertaTratado = Alerta & { justificativa: string; tratado_em: string; por: string };

const JANELA_ABASTECIMENTO = 90;
const JANELA_PRECO = 60;

/** Os alertas de hoje, separados em abertos e tratados. Null se alguma leitura falhar. */
export async function carregarAlertas(supabase: Banco, hoje: string): Promise<{ abertos: Alerta[]; tratados: AlertaTratado[] } | null> {
  const ate = somarDias(hoje, DIAS_VENCIMENTO);
  const desde = somarDias(hoje, -DIAS_VENCIMENTO);
  const [abastecimentos, contratos, locacoes, cessoes, ordens, veiculos, tratados, presencas, frota] = await Promise.all([
    supabase.from("abastecimentos").select("id, data, veiculo_id, alertas").is("cancelado_em", null).neq("alertas", "{}")
      .gte("data", somarDias(hoje, -JANELA_ABASTECIMENTO)).order("data", { ascending: false }).limit(500),
    supabase.from("contratos").select("id, numero, fim, fornecedores(nome)").lte("fim", ate).gte("fim", desde),
    supabase.from("locacoes").select("id, veiculo_id, numero, fim").not("fim", "is", null).lte("fim", ate).gte("fim", desde),
    supabase.from("cessoes").select("id, veiculo_id, numero, fim_previsto").lte("fim_previsto", ate).gte("fim_previsto", desde),
    supabase.from("os_veiculos").select("os_id, veiculo_id, ordens_servico!inner(numero, data_os, situacao)").is("cancelado_em", null)
      .eq("ordens_servico.situacao", "aberta").order("os_id").limit(1000),
    supabase.from("veiculos_situacao").select("id, placa, modelo, uo_nome").limit(1000),
    supabase.from("alertas_tratados").select("chave, justificativa, tratado_em, tratado_por"),
    supabase.from("presencas_posto").select("id, situacao, distancia_m, registrada_em, fornecedores(nome), condutores(nome)").neq("situacao", "dentro")
      .gte("registrada_em", `${somarDias(hoje, -JANELA_ABASTECIMENTO)}T00:00:00Z`).order("registrada_em", { ascending: false }).limit(200),
    supabase.rpc("frota_ao_vivo"),
  ]);
  if (abastecimentos.error || contratos.error || locacoes.error || cessoes.error || ordens.error || veiculos.error || tratados.error || presencas.error || frota.error) return null;

  const [cnhs, custos, planos, cotas, unidades, ajustes] = await Promise.all([
    supabase.from("condutores").select("id, nome, cnh_validade").eq("ativo", true).lte("cnh_validade", somarDias(hoje, DIAS_CNH)).limit(500),
    custosVeiculos(supabase, `${hoje.slice(0, 4)}-01-01`, hoje),
    supabase.rpc("planos_com_leitura"),
    supabase.rpc("cotas_com_consumo"),
    supabase.from("unidades").select("id, nome"),
    supabase.from("movimentos_tanque").select("id, data, litros, acima_de_2pct, tanques(nome)").eq("tipo", "ajuste")
      .gte("data", somarDias(hoje, -DIAS_VENCIMENTO)).limit(200),
  ]);
  const [multas, licencas, sinistros, pecas, precos] = await Promise.all([
    supabase.from("multas").select("id, auto, veiculo_id, indicar_ate, situacao").in("situacao", ["indicar", "pagar"]).limit(500),
    supabase.from("vencimentos").select("id, veiculo_id, tipo, vence_em").eq("ativo", true).lte("vence_em", ate).limit(500),
    supabase.from("sinistros").select("id, ano, numero, data, veiculo_id, seguro_acionado, veiculos(valor_mercado), sinistro_orcamentos(valor)")
      .is("encerrado_em", null).eq("seguro_acionado", false).limit(200),
    supabase.rpc("saldos_pecas"),
    supabase.rpc("preco_anp", { p_de: somarDias(hoje, -JANELA_PRECO), p_ate: hoje }),
  ]);
  if (multas.error || licencas.error || sinistros.error || pecas.error || precos.error) return null;
  if (cnhs.error || !custos || planos.error || cotas.error || unidades.error || ajustes.error) return null;
  const nomeUnidade = new Map(unidades.data.map((u) => [u.id, u.nome]));

  const porId = new Map(veiculos.data.map((v) => [v.id, { placa: v.placa ?? v.modelo, secretaria: v.uo_nome ?? "" }]));
  const vistas = new Set<string>();
  const ordensAbertas = ordens.data.flatMap((l) => {
    const o = um(l.ordens_servico as { numero: string; data_os: string } | { numero: string; data_os: string }[] | null);
    if (!o || vistas.has(l.os_id) || o.data_os > somarDias(hoje, -DIAS_OS)) return [];
    vistas.add(l.os_id);
    return [{ id: l.os_id, numero: o.numero, data_os: o.data_os, veiculo_id: l.veiculo_id }];
  });

  const todos = montarAlertas({
    hoje,
    precos: (precos.data as LinhaPreco[]).flatMap((l) => {
      const c = comparar(l);
      if (!c.acima) return [];
      const texto = `${l.posto}: R$ ${decimal2(l.preco)} na semana de ${br(l.semana)}, ${porcento(c.diferenca)} sobre a ANP.`;
      return [{ chave: `preco:${l.fornecedor_id}:${l.combustivel}:${l.semana}`.toLowerCase(), dia: l.ultimo, texto }];
    }),
    veiculo: (id) => (id ? porId.get(id) : undefined),
    abastecimentos: abastecimentos.data,
    vencimentos: [
      ...contratos.data.map((c) => ({
        chave: `contrato:${c.id}`, rotulo: `${um(c.fornecedores as { nome: string } | { nome: string }[] | null)?.nome ?? "Fornecedor"}, contrato ${c.numero}.`,
        fim: c.fim, veiculo_id: null, href: "/fornecedores",
      })),
      ...locacoes.data.map((l) => ({ chave: `locacao:${l.id}`, rotulo: `Locação, contrato ${l.numero}.`, fim: l.fim!, veiculo_id: l.veiculo_id, href: `/locados/${l.id}` })),
      ...cessoes.data.map((c) => ({ chave: `cessao:${c.id}`, rotulo: `Termo de cessão ${c.numero}.`, fim: c.fim_previsto, veiculo_id: c.veiculo_id, href: `/cedidos/${c.id}` })),
    ],
    ordens: ordensAbertas,
    multas: multas.data.map((m) => ({ id: m.id, auto: m.auto, veiculo_id: m.veiculo_id, prazo: m.indicar_ate, indicar: m.situacao === "indicar" })),
    licencas: licencas.data.map((l) => ({ id: l.id, veiculo_id: l.veiculo_id, rotulo: l.tipo === "seguro" ? "Seguro" : "Licenciamento", vence: l.vence_em })),
    inserviveis: sinistros.data.flatMap((s) => {
      const valores = (s.sinistro_orcamentos as { valor: number }[]).map((o) => Number(o.valor));
      const mercado = um(s.veiculos as { valor_mercado: number | null } | { valor_mercado: number | null }[] | null)?.valor_mercado;
      return inservivel(valores.length ? Math.min(...valores) : null, mercado ? Number(mercado) : null, s.seguro_acionado)
        ? [{ id: s.id, codigo: codigoSinistro(s), veiculo_id: s.veiculo_id, data: s.data }]
        : [];
    }),
    pecas: ((pecas.data ?? []) as { id: string; nome: string; saldo: number; minimo: number }[])
      .filter((p) => Number(p.saldo) < Number(p.minimo)).map((p) => ({ id: p.id, nome: p.nome, saldo: Number(p.saldo), minimo: Number(p.minimo) })),
    cnhs: cnhs.data.map((c) => ({ id: c.id, nome: c.nome, validade: c.cnh_validade })),
    parados: custos.filter((l) => naFrota(l) && diasParado(l, hoje) > DIAS_REMANEJAR).map((l) => ({ veiculo_id: l.veiculo_id, dias: diasParado(l, hoje) })),
    antieconomicos: custos.filter(antieconomico).map((l) => ({ veiculo_id: l.veiculo_id, fracao: Math.floor((l.manutencao_ano / l.valor_mercado!) * 100) })),
    revisoes: ((planos.data ?? []) as (LinhaPlano & { id: string; veiculo_id: string; item: string })[]).flatMap((p) => {
      const { nivel } = situacaoPlano(p);
      return nivel === "erro" || nivel === "aviso" ? [{ id: p.id, veiculo_id: p.veiculo_id, item: p.item, vencida: nivel === "erro" }] : [];
    }),
    cotas: ((cotas.data ?? []) as { id: string; veiculo_id: string | null; unidade_id: string | null; litros_mes: number; consumido: number }[]).map((c) => ({
      id: c.id, veiculo_id: c.veiculo_id, litros: c.litros_mes, consumido: c.consumido,
      quem: c.veiculo_id ? (porId.get(c.veiculo_id)?.placa ?? "Veículo") : (nomeUnidade.get(c.unidade_id!) ?? "Secretaria"),
    })),
    ajustes: ajustes.data.map((m) => ({
      id: m.id, dia: m.data, litros: Number(m.litros), grave: m.acima_de_2pct,
      tanque: um(m.tanques as { nome: string } | { nome: string }[] | null)?.nome ?? "Tanque",
    })),
    semSinal: ((frota.data ?? []) as { viagem_id: string; veiculo: string; motorista: string; situacao: string }[])
      .filter((v) => v.situacao === "sem_sinal").map((v) => ({ viagem_id: v.viagem_id, veiculo: v.veiculo, motorista: v.motorista, dia: hoje })),
    presencas: presencas.data.map((p) => ({
      id: p.id, situacao: p.situacao as "fora" | "sem_posicao", distancia_m: p.distancia_m, dia: p.registrada_em.slice(0, 10),
      posto: um(p.fornecedores as { nome: string } | { nome: string }[] | null)?.nome ?? "posto",
      motorista: um(p.condutores as { nome: string } | { nome: string }[] | null)?.nome ?? "Motorista",
    })),
  });

  const feitos = new Map(tratados.data.map((t) => [t.chave, t]));
  const { data: pessoas } = await supabase.from("usuarios").select("id, nome").in("id", [...new Set(tratados.data.map((t) => t.tratado_por).filter((x): x is string => !!x))]);
  const nomes = new Map(pessoas?.map((p) => [p.id, p.nome]));
  return {
    abertos: todos.filter((a) => !feitos.has(a.chave)),
    tratados: todos.flatMap((a) => {
      const t = feitos.get(a.chave);
      return t ? [{ ...a, justificativa: t.justificativa, tratado_em: t.tratado_em, por: nomes.get(t.tratado_por ?? "") ?? "Pessoa da entidade" }] : [];
    }),
  };
}
