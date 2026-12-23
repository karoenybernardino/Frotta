// Portal da Transparência: as mesmas tabelas saem na tela e nos arquivos abertos. Sem banco.
import { z } from "zod";
import { MESES } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { decimal1, decimal2, ultimosMeses } from "@/lib/painel/painel";
import type { Relatorio } from "@/lib/relatorios/dados";
import { COMBUSTIVEIS, COMBUSTIVEIS_994, FORMAS_COBRANCA, SITUACOES, UNIDADES_MEDIDA, VINCULACOES } from "@/lib/sim/dominios";

export const TIPOS_PORTAL = { posto: "Combustível", oficina: "Manutenção", locadora: "Locação", administradora: "Cartão combustível" } as const;

export type Entidade = { id: string; nome: string; municipio: string; linha2: string; rodape: string };
export type Veiculo = {
  placa: string | null; marca: string; modelo: string; ano: number; cor: string; combustivel: string;
  secretaria: string | null; posse: string; situacao: string | null; manutencao: boolean;
  hodometro: number | null; contrato: string | null;
};
export type Fornecedor = { nome: string; tipo: string; cnpj: string | null; endereco: string | null; contratos: string | null };
export type Gasto = {
  mes: string; placa: string | null; veiculo: string; secretaria: string | null;
  combustivel: number; manutencao: number; locacao: number; km: number; km_consumo: number | null; litros: number | null;
};
export type Abastecimento = { data: string; placa: string | null; modelo: string; combustivel: string; quantidade: number; unidade: string; valor: number; hodometro: number; posto: string };
export type Manutencao = { data: string; placa: string | null; modelo: string; servico: string; oficina: string; valor: number; ordem: string; empenho: string };
export type Locacao = { placa: string | null; modelo: string; locadora: string; contrato: string; forma: string; unitario: number; valor: number };
export type Contrato = { numero: string; fornecedor: string; cnpj: string | null; tipo: string; inicio: string; fim: string | null; executado: number };

export type Dados = {
  veiculos: Veiculo[];
  fornecedores: Fornecedor[];
  gastos: Gasto[];
  abastecimentos: Abastecimento[];
  manutencoes: Manutencao[];
  locacoes: Locacao[];
  contratos: Contrato[];
};
export type Recurso = keyof Dados;
export const RECURSOS = ["veiculos", "fornecedores", "gastos", "abastecimentos", "manutencoes", "locacoes", "contratos"] as const satisfies readonly Recurso[];
export const ehRecurso = (r: string): r is Recurso => (RECURSOS as readonly string[]).includes(r);

export const AGRUPAR = { mes: "Por mês", ano: "Por ano", secretaria: "Por secretaria", veiculo: "Por veículo" } as const;
export type Agrupar = keyof typeof AGRUPAR;
export const ehAgrupar = (g: string | undefined): g is Agrupar => !!g && Object.hasOwn(AGRUPAR, g);

export const cnpjValido = (v: string) => /^\d{14}$/.test(v);

/** AAAA-MM do pedido; sem pedido válido, o mês anterior ao de hoje (o último fechado). */
export function mesDoPortal(pedido: string | undefined, hoje: string): string {
  if (pedido && /^20\d{2}-(0[1-9]|1[0-2])$/.test(pedido) && pedido <= hoje.slice(0, 7)) return pedido;
  const anterior = ultimosMeses(hoje.slice(0, 7).replace("-", ""), 2)[0]!;
  return `${anterior.slice(0, 4)}-${anterior.slice(4)}`;
}

export const nomeDoMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
export const reais = (v: number) => `R$ ${decimal2(v)}`;

export function somarGastos(linhas: Gasto[]) {
  const s = (f: (g: Gasto) => number) => Math.round(linhas.reduce((t, g) => t + f(g), 0) * 100) / 100;
  const litros = s((g) => g.litros ?? 0);
  const combustivel = s((g) => g.combustivel), manutencao = s((g) => g.manutencao), locacao = s((g) => g.locacao);
  return {
    combustivel, manutencao, locacao,
    total: Math.round((combustivel + manutencao + locacao) * 100) / 100,
    km: s((g) => g.km),
    // Sem dado suficiente fica "sem dado", nunca zero.
    kmPorLitro: litros > 0 ? s((g) => g.km_consumo ?? 0) / litros : null,
  };
}

export function agruparGastos(gastos: Gasto[], por: Agrupar, mes: string) {
  const meses = ultimosMeses(mes.replace("-", ""), 3).map((m) => `${m.slice(0, 4)}-${m.slice(4)}`);
  const usados = gastos.filter((g) =>
    por === "mes" ? meses.includes(g.mes) : por === "ano" ? g.mes.slice(0, 4) >= String(Number(mes.slice(0, 4)) - 2) && g.mes <= mes : g.mes === mes,
  );
  const chave = (g: Gasto) =>
    por === "mes" ? g.mes : por === "ano" ? g.mes.slice(0, 4) : por === "secretaria" ? (g.secretaria ?? "Sem secretaria") : `${g.placa ?? "Sem placa"}, ${g.veiculo}`;
  return [...Map.groupBy(usados, chave)]
    .map(([nome, ls]) => ({ nome, ...somarGastos(ls) }))
    .sort((a, b) => (por === "mes" || por === "ano" ? a.nome.localeCompare(b.nome) : b.total - a.total));
}

export function tabelaGastos(gastos: Gasto[], por: Agrupar, mes: string): Relatorio {
  const coluna = { mes: "Mês", ano: "Ano", secretaria: "Secretaria", veiculo: "Veículo" }[por];
  return {
    titulo: `Gastos ${AGRUPAR[por].toLowerCase()}`,
    texto: por === "mes" ? "Últimos três meses." : por === "ano" ? "Últimos três anos." : nomeDoMes(mes),
    cabecalho: [coluna, "Combustível", "Manutenção", "Locação", "Total", "Km", "km/L"],
    linhas: agruparGastos(gastos, por, mes).map((l) => [
      por === "mes" ? nomeDoMes(l.nome) : l.nome,
      decimal2(l.combustivel), decimal2(l.manutencao), decimal2(l.locacao), decimal2(l.total), l.km.toLocaleString("pt-BR"),
      l.kmPorLitro === null ? "sem dado" : decimal1(l.kmPorLitro),
    ]),
    numericas: [1, 2, 3, 4, 5, 6],
    nota: "Valores em reais, do controle da frota. Empenho e pagamento oficiais estão no portal da contabilidade do município.",
  };
}

const nome = <T extends Record<string, string>>(dominio: T, c: string | null) => (c ? (dominio[c as keyof T] ?? c) : "");
const t = (titulo: string, cabecalho: string[], linhas: string[][], numericas: number[] = []): Relatorio => ({
  titulo, texto: "", cabecalho, linhas, numericas, nota: "Sem dados pessoais (Lei 13.709/2018).",
});

export const situacaoPublica = (v: Veiculo) => (v.manutencao ? "Em manutenção" : nome(SITUACOES, v.situacao) || "Sem lotação");

/** Uma tabela por recurso; `gastos` vem aqui mês a mês (a tela agrupa com tabelaGastos). */
export function tabela<R extends Recurso>(recurso: R, dados: Dados[R]): Relatorio {
  const d = dados as Dados[Recurso];
  switch (recurso as Recurso) {
    case "veiculos":
      return t("Veículos da frota", ["Placa", "Veículo", "Ano", "Cor", "Combustível", "Secretaria", "Posse", "Situação", "Hodômetro", "Contrato de locação"],
        (d as Veiculo[]).map((v) => [v.placa ?? "Sem placa", `${v.marca} ${v.modelo}`, String(v.ano), v.cor, nome(COMBUSTIVEIS, v.combustivel), v.secretaria ?? "", nome(VINCULACOES, v.posse), situacaoPublica(v), v.hodometro?.toLocaleString("pt-BR") ?? "", v.contrato ?? ""]));
    case "fornecedores":
      return t("Fornecedores credenciados", ["Fornecedor", "CNPJ", "Endereço", "O que fornece", "Contratos vigentes"],
        (d as Fornecedor[]).map((f) => [f.nome, f.cnpj ?? "", f.endereco ?? "", nome(TIPOS_PORTAL, f.tipo), f.contratos ?? ""]));
    case "gastos":
      return t("Gastos por veículo e mês", ["Mês", "Placa", "Veículo", "Secretaria", "Combustível", "Manutenção", "Locação", "Km"],
        (d as Gasto[]).map((g) => [g.mes, g.placa ?? "Sem placa", g.veiculo, g.secretaria ?? "", decimal2(g.combustivel), decimal2(g.manutencao), decimal2(g.locacao), String(g.km)]), [4, 5, 6, 7]);
    case "abastecimentos":
      return t("Abastecimentos", ["Data", "Placa", "Veículo", "Combustível", "Quantidade", "Unidade", "Valor", "Hodômetro", "Posto"],
        (d as Abastecimento[]).map((a) => [br(a.data), a.placa ?? "Sem placa", a.modelo, nome(COMBUSTIVEIS_994, a.combustivel), decimal2(a.quantidade), nome(UNIDADES_MEDIDA, a.unidade), decimal2(a.valor), a.hodometro.toLocaleString("pt-BR"), a.posto]), [4, 6, 7]);
    case "manutencoes":
      return t("Manutenções", ["Data", "Placa", "Veículo", "Serviço", "Oficina", "Valor", "Ordem", "Empenho"],
        (d as Manutencao[]).map((m) => [br(m.data), m.placa ?? "Sem placa", m.modelo, m.servico, m.oficina, decimal2(m.valor), m.ordem, m.empenho]), [5]);
    case "locacoes":
      return t("Locações", ["Placa", "Veículo", "Locadora", "Contrato", "Cobrança", "Valor no mês"],
        (d as Locacao[]).map((l) => [l.placa ?? "Sem placa", l.modelo, l.locadora, l.contrato, `${reais(l.unitario)} ${nome(FORMAS_COBRANCA, l.forma)}`, decimal2(l.valor)]), [5]);
    case "contratos":
      return t("Contratos da frota", ["Contrato", "Fornecedor", "CNPJ", "Tipo", "Início", "Fim", "Executado"],
        (d as Contrato[]).map((c) => [c.numero, c.fornecedor, c.cnpj ?? "", nome(TIPOS_PORTAL, c.tipo), br(c.inicio), c.fim ? br(c.fim) : "", decimal2(c.executado)]), [6]);
  }
}

export const ASSUNTOS = ["Veículos da frota", "Combustível", "Manutenção", "Locação e contratos", "Outro assunto"] as const;
export const esquemaPedidoCidadao = z.object({
  cnpj: z.string().regex(/^\d{14}$/),
  nome: z.string().trim().min(3, "Escreva seu nome.").max(80),
  documento: z.string().transform((v) => v.replace(/\D/g, "")).pipe(z.string().regex(/^(\d{11}|\d{14})$/, "CPF tem 11 números e CNPJ tem 14.")),
  email: z.email("Confira o e-mail.").max(120),
  assunto: z.enum(ASSUNTOS, "Escolha o assunto."),
  descricao: z.string().trim().min(20, "Escreva pelo menos 20 letras.").max(1000),
});
