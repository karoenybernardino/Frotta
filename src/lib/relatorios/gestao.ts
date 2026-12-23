import "server-only";
// Relatórios da Etapa 9a: custo, ociosos, alertas e portal.
import { carregarAlertas } from "@/lib/alertas/dados";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { custosVeiculos, fimDoMes, inicioDoMes } from "@/lib/gestao/dados";
import { antieconomico, custoPorKm, DESTINOS, DIAS_OCIOSO, diasParado, ocioso, somaTotal, total, type LinhaCusto } from "@/lib/gestao/gestao";
import { decimal2 } from "@/lib/painel/painel";
import type { clienteSessao } from "@/lib/supabase/servidor";
import type { Relatorio } from "./dados";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
type Corte = { secretaria: string; veiculo: string };

const n0 = (v: number) => v.toLocaleString("pt-BR");
const nome = (l: LinhaCusto) => `${l.marca} ${l.modelo}`;
const cortar = (ls: LinhaCusto[], f: Corte) =>
  ls.filter((l) => (!f.secretaria || (l.secretaria ?? "") === f.secretaria) && (!f.veiculo || l.veiculo_id === f.veiculo));

export async function relatorioCusto(supabase: Banco, f: Corte & { de: string; mes: string }): Promise<Relatorio | null> {
  const todos = await custosVeiculos(supabase, inicioDoMes(f.de), fimDoMes(f.mes));
  if (!todos) return null;
  const ls = cortar(todos, f).sort((a, b) => total(b) - total(a) || nome(a).localeCompare(nome(b)));
  const periodo = f.de === f.mes ? nomeMes(f.mes) : `${nomeMes(f.de)} a ${nomeMes(f.mes)}`;
  const coluna = (campo: "combustivel" | "manutencao" | "locacao" | "despesas") => decimal2(ls.reduce((s, l) => s + Math.round(l[campo] * 100), 0) / 100);
  return {
    titulo: "Custo por veículo",
    texto: `Combustível, manutenção, locação e outras despesas em ${periodo}${f.secretaria ? `, ${f.secretaria}` : ""}.`,
    cabecalho: ["Placa", "Veículo", "Secretaria", "Combustível (R$)", "Manutenção (R$)", "Locação (R$)", "Outras (R$)", "Total (R$)", "Km", "R$ por km"],
    numericas: [3, 4, 5, 6, 7, 8, 9],
    linhas: ls.map((l) => {
      const porKm = custoPorKm(l);
      return [l.placa ?? "Sem placa", nome(l), l.secretaria ?? "", decimal2(l.combustivel), decimal2(l.manutencao), decimal2(l.locacao), decimal2(l.despesas), decimal2(total(l)), n0(l.km), porKm === null ? "sem dado" : decimal2(porKm)];
    }),
    total: ls.length ? ["Total da lista", "", "", coluna("combustivel"), coluna("manutencao"), coluna("locacao"), coluna("despesas"), decimal2(somaTotal(ls)), n0(ls.reduce((s, l) => s + l.km, 0)), ""] : undefined,
    nota: "Km é a diferença entre a maior e a menor leitura do período. Locação cobrada por hora não entra no total. Combustível de tanque próprio também não.",
  };
}

export async function relatorioOciosos(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const dia = hoje();
  const [todos, decisoes] = await Promise.all([
    custosVeiculos(supabase, `${dia.slice(0, 4)}-01-01`, dia),
    supabase.from("decisoes_destino").select("veiculo_id, destino").order("decidido_em").limit(1000),
  ]);
  if (!todos || decisoes.error) return null;
  // Em ordem de data: a última decisão de cada veículo fica.
  const decidido = new Map(decisoes.data.map((d) => [d.veiculo_id, DESTINOS[d.destino as keyof typeof DESTINOS]]));
  const ls = cortar(todos, f).filter((l) => ocioso(l, dia) || antieconomico(l)).sort((a, b) => diasParado(b, dia) - diasParado(a, dia));
  return {
    titulo: "Ociosos e antieconômicos",
    texto: `Candidatos a remanejar, devolver ou leiloar em ${br(dia)}${f.secretaria ? `, ${f.secretaria}` : ""}.`,
    cabecalho: ["Placa", "Veículo", "Secretaria", "Motivo", "Dias parado", "Manutenção no ano (R$)", "Valor de mercado (R$)", "R$ por km", "Decisão"],
    numericas: [4, 5, 6, 7],
    linhas: ls.map((l) => {
      const porKm = custoPorKm(l);
      return [
        l.placa ?? "Sem placa", nome(l), l.secretaria ?? "", [ocioso(l, dia) && "Ocioso", antieconomico(l) && "Antieconômico"].filter(Boolean).join(" e "),
        String(diasParado(l, dia)), decimal2(l.manutencao_ano), l.valor_mercado ? decimal2(l.valor_mercado) : "sem dado",
        porKm === null ? "sem dado" : decimal2(porKm), decidido.get(l.veiculo_id) ?? "A decidir",
      ];
    }),
    nota: `Ocioso: situação ociosa ou mais de ${DIAS_OCIOSO} dias sem abastecer, viajar ou entrar em ordem de serviço. Antieconômico: manutenção no ano igual ou acima de 30% do valor de mercado. R$ por km é o do ano.`,
  };
}

export async function relatorioAlertas(supabase: Banco, f: Corte & { de: string; mes: string }): Promise<Relatorio | null> {
  const [alertas, veiculo] = await Promise.all([
    carregarAlertas(supabase, hoje()),
    f.veiculo ? supabase.from("veiculos").select("placa, modelo").eq("id", f.veiculo).maybeSingle() : Promise.resolve(null),
  ]);
  if (!alertas || veiculo?.error) return null;
  const placa = veiculo?.data ? (veiculo.data.placa ?? veiculo.data.modelo) : null;
  const [de, ate] = [inicioDoMes(f.de), fimDoMes(f.mes)];
  const linhas = [
    ...alertas.abertos.map((a) => ({ a, situacao: "Aberto", por: "", providencia: "" })),
    ...alertas.tratados.map((a) => ({ a, situacao: "Tratado", por: a.por, providencia: a.justificativa })),
  ]
    // Vencimento futuro continua valendo: o corte é só pelo começo, e pelo fim para o que já passou.
    .filter(({ a }) => a.quando >= de && (a.quando <= ate || a.quando > hoje()))
    .filter(({ a }) => (!f.secretaria || a.secretaria === f.secretaria) && (!f.veiculo || a.placa === placa))
    .map(({ a, situacao, por, providencia }) => [situacao, a.gravidade, a.tipo, a.titulo, a.texto, a.placa ?? "", a.secretaria, br(a.quando), por, providencia]);
  return {
    titulo: "Alertas e irregularidades",
    texto: `O que caiu nas regras de alerta de ${nomeMes(f.de)} a ${nomeMes(f.mes)}.`,
    cabecalho: ["Situação", "Gravidade", "Tipo", "Alerta", "Detalhe", "Veículo", "Secretaria", "Quando", "Responsável", "Providência"],
    numericas: [],
    linhas,
    nota: `${linhas.length} ${linhas.length === 1 ? "alerta" : "alertas"}. A lista é a de hoje: alerta cuja causa foi corrigida sai dela.`,
  };
}

export async function relatorioPortal(supabase: Banco): Promise<Relatorio | null> {
  const { data, error } = await supabase.from("portal_decisoes").select("ligado, motivo, decidido_em, decidido_por").order("decidido_em", { ascending: false }).limit(200);
  if (error) return null;
  const pessoas = await supabase.from("usuarios").select("id, nome").in("id", [...new Set(data.flatMap((d) => d.decidido_por ?? []))]);
  const nomes = new Map(pessoas.data?.map((p) => [p.id, p.nome]));
  const ligado = data[0]?.ligado ?? false;
  return {
    titulo: "Decisões do Portal da Transparência",
    texto: `Situação atual: ${ligado ? "ligado" : "desligado"}.`,
    cabecalho: ["Quando", "Decisão", "Quem", "Motivo"],
    numericas: [],
    linhas: data.map((d) => [dataHora(d.decidido_em), d.ligado ? "Ligado" : "Desligado", nomes.get(d.decidido_por ?? "") ?? "Prefeito", d.motivo]),
    nota: "O portal começa desligado. Só o prefeito (na Câmara, o presidente) liga ou desliga.",
  };
}
