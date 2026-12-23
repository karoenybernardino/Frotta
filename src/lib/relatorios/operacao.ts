import "server-only";
// Relatórios da Etapa 9b: multas, vencimentos, sinistros, despesas e peças.
import { diasEntre } from "@/lib/alertas/alertas";
import { hoje } from "@/lib/entidade/regras";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { fimDoMes, inicioDoMes } from "@/lib/gestao/dados";
import { codigoSinistro, SITUACOES_MULTA, situacaoPrazo, TIPOS_DESPESA, TIPOS_SINISTRO, TIPOS_VENCIMENTO } from "@/lib/ocorrencias/ocorrencias";
import { decimal2 } from "@/lib/painel/painel";
import type { clienteSessao } from "@/lib/supabase/servidor";
import type { Relatorio } from "./dados";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
type Corte = { secretaria: string; veiculo: string };
type Periodo = Corte & { de: string; mes: string; condutor?: string };

const periodo = (f: Periodo) => (f.de === f.mes ? nomeMes(f.mes) : `${nomeMes(f.de)} a ${nomeMes(f.mes)}`);
const soma = (ls: { valor: number | string }[]) => ls.reduce((s, l) => s + Math.round(Number(l.valor) * 100), 0) / 100;

// Placa e secretaria de cada veículo, numa consulta só, já com o corte pedido.
async function frota(supabase: Banco, f: Corte) {
  const { data, error } = await supabase.from("veiculos_situacao").select("id, placa, modelo, uo_nome").limit(1000);
  if (error) return null;
  const porId = new Map(data.map((v) => [v.id, { nome: v.placa ?? v.modelo, secretaria: v.uo_nome ?? "" }]));
  return {
    de: (id: string) => porId.get(id) ?? { nome: "", secretaria: "" },
    entra: (id: string) => (!f.veiculo || id === f.veiculo) && (!f.secretaria || porId.get(id)?.secretaria === f.secretaria),
  };
}

export async function relatorioMultas(supabase: Banco, f: Periodo): Promise<Relatorio | null> {
  const [v, r] = await Promise.all([
    frota(supabase, f),
    supabase.from("multas").select("veiculo_id, condutor_id, auto, data, descricao, pontos, valor, situacao, indicar_ate, pago_em, motivo_recurso, condutores(nome)")
      .gte("data", inicioDoMes(f.de)).lte("data", fimDoMes(f.mes)).order("data").limit(1000),
  ]);
  if (!v || r.error) return null;
  const ls = r.data.filter((m) => v.entra(m.veiculo_id) && (!f.condutor || m.condutor_id === f.condutor));
  return {
    titulo: "Multas",
    texto: `Infrações de ${periodo(f)}${f.secretaria ? `, ${f.secretaria}` : ""}.`,
    cabecalho: ["Auto", "Data", "Veículo", "Secretaria", "Condutor", "Infração", "Pontos", "Valor (R$)", "Situação", "Prazo", "Pago em", "Recurso"],
    numericas: [6, 7],
    linhas: ls.map((m) => {
      const c = m.condutores as unknown as { nome: string } | null;
      return [m.auto, br(m.data), v.de(m.veiculo_id).nome, v.de(m.veiculo_id).secretaria, c?.nome ?? "A indicar", m.descricao, String(m.pontos), decimal2(m.valor),
        SITUACOES_MULTA[m.situacao as keyof typeof SITUACOES_MULTA], br(m.indicar_ate), m.pago_em ? br(m.pago_em) : "", m.motivo_recurso ?? ""];
    }),
    total: ls.length ? ["Total da lista", "", "", "", "", "", "", decimal2(soma(ls)), "", "", "", ""] : undefined,
    nota: "O prazo é o de indicação do condutor: 30 dias depois do recebimento da notificação.",
  };
}

export async function relatorioVencimentos(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [v, r] = await Promise.all([frota(supabase, f), supabase.from("vencimentos").select("veiculo_id, tipo, vence_em, comprovante").eq("ativo", true).order("vence_em").limit(1000)]);
  if (!v || r.error) return null;
  const dia = hoje();
  return {
    titulo: "Licenciamento e seguro",
    texto: `Vencimentos em ${br(dia)}${f.secretaria ? `, ${f.secretaria}` : ""}.`,
    cabecalho: ["Veículo", "Secretaria", "Documento", "Vence em", "Situação", "Comprovante"],
    numericas: [],
    linhas: r.data.filter((l) => v.entra(l.veiculo_id)).map((l) => [v.de(l.veiculo_id).nome, v.de(l.veiculo_id).secretaria, TIPOS_VENCIMENTO[l.tipo as keyof typeof TIPOS_VENCIMENTO], br(l.vence_em), situacaoPrazo(diasEntre(dia, l.vence_em)).rotulo, l.comprovante]),
    nota: "Só entra o registro em vigor de cada documento.",
  };
}

export async function relatorioSinistros(supabase: Banco, f: Periodo): Promise<Relatorio | null> {
  const [v, r] = await Promise.all([
    frota(supabase, f),
    supabase.from("sinistros").select("veiculo_id, ano, numero, tipo, data, boletim, seguro_acionado, encerrado_em, sinistro_orcamentos(valor)")
      .gte("data", inicioDoMes(f.de)).lte("data", fimDoMes(f.mes)).order("data").limit(1000),
  ]);
  if (!v || r.error) return null;
  return {
    titulo: "Sinistros",
    texto: `Acidentes, furtos e roubos de ${periodo(f)}${f.secretaria ? `, ${f.secretaria}` : ""}.`,
    cabecalho: ["Código", "Data", "Veículo", "Secretaria", "Tipo", "BO", "Orçamentos", "Menor orçamento (R$)", "Seguro", "Situação"],
    numericas: [6, 7],
    linhas: r.data.filter((s) => v.entra(s.veiculo_id)).map((s) => {
      const valores = (s.sinistro_orcamentos as { valor: number }[]).map((o) => Number(o.valor));
      return [codigoSinistro(s), br(s.data), v.de(s.veiculo_id).nome, v.de(s.veiculo_id).secretaria, TIPOS_SINISTRO[s.tipo as keyof typeof TIPOS_SINISTRO], s.boletim,
        String(valores.length), valores.length ? decimal2(Math.min(...valores)) : "", s.seguro_acionado ? "Acionado" : "Não", s.encerrado_em ? "Reparo liberado" : "Aberto"];
    }),
    nota: "O reparo só é liberado com os três orçamentos.",
  };
}

export async function relatorioDespesas(supabase: Banco, f: Periodo): Promise<Relatorio | null> {
  const [v, r] = await Promise.all([
    frota(supabase, f),
    supabase.from("despesas").select("veiculo_id, tipo, data, valor, fornecedor, comprovante").is("cancelado_em", null)
      .gte("data", inicioDoMes(f.de)).lte("data", fimDoMes(f.mes)).order("data").limit(2000),
  ]);
  if (!v || r.error) return null;
  const ls = r.data.filter((d) => v.entra(d.veiculo_id));
  return {
    titulo: "Outras despesas do veículo",
    texto: `Pedágio, estacionamento, lavagem e outras de ${periodo(f)}${f.secretaria ? `, ${f.secretaria}` : ""}.`,
    cabecalho: ["Data", "Veículo", "Secretaria", "Tipo", "Fornecedor", "Comprovante", "Valor (R$)"],
    numericas: [6],
    linhas: ls.map((d) => [br(d.data), v.de(d.veiculo_id).nome, v.de(d.veiculo_id).secretaria, TIPOS_DESPESA[d.tipo as keyof typeof TIPOS_DESPESA], d.fornecedor, d.comprovante, decimal2(d.valor)]),
    total: ls.length ? ["Total da lista", "", "", "", "", "", decimal2(soma(ls))] : undefined,
    nota: "Não alimentam o SIM. Entram no custo por veículo.",
  };
}

export async function relatorioPecas(supabase: Banco): Promise<Relatorio | null> {
  const { data, error } = await supabase.rpc("saldos_pecas");
  if (error) return null;
  return {
    titulo: "Estoque de peças",
    texto: `Saldo em ${br(hoje())}.`,
    cabecalho: ["Peça", "Código", "Unidade", "Saldo", "Mínimo", "Onde fica"],
    numericas: [3, 4],
    linhas: (data as { nome: string; codigo: string; unidade: string; saldo: number; minimo: number; local: string }[])
      .map((p) => [p.nome, p.codigo, p.unidade, decimal2(p.saldo), decimal2(p.minimo), p.local]),
    nota: "O saldo é a soma das entradas por nota menos as saídas em ordem de serviço.",
  };
}
