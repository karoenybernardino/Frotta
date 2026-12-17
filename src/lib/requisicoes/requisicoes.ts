// Requisição de abastecimento, cotas, nota do posto e cotação de manutenção (etapa 8b). Sem banco.
import { z } from "zod";
import { data, decimal, inteiro, texto } from "@/lib/frota/comum";

export const COMBUSTIVEIS = { G: "Gasolina", E: "Etanol", D: "Diesel", N: "GNV", L: "Elétrico" } as const;
export const URGENCIAS = { normal: "Normal", alta: "Alta", parado: "Veículo parado" } as const;

export const SITUACAO_REQUISICAO = {
  emitida: ["aviso", "Aguardando o posto"],
  confirmada: ["ok", "Abastecido"],
  cancelada: ["neutro", "Cancelada"],
} as const;
export const SITUACAO_COTACAO = {
  pedida: ["aviso", "Esperando orçamento"],
  orcada: ["neutro", "Orçado"],
  escolhida: ["ok", "Escolhida"],
  recusada: ["neutro", "Não escolhida"],
} as const;

const id = z.guid();
const motivo = texto(10, 300, "Explique o motivo (pelo menos 10 letras).");

export const esquemaRequisicao = z.object({
  veiculo: id,
  fornecedor: id,
  combustivel: z.enum(["G", "E", "D", "N", "L"], "Escolha o combustível."),
  litros: decimal(3, "Informe os litros (ex.: 30 ou 30,5)."),
});
export const esquemaCancelar = z.object({ id, motivo });
export const esquemaRegra = z.object({
  exigir: z.enum(["sim", "nao"]).transform((v) => v === "sim"),
  horas: inteiro(168, "A validade vai de 1 a 168 horas.").refine((n) => n >= 1, "A validade vai de 1 a 168 horas."),
});
export const esquemaCota = z
  .object({ veiculo: z.union([z.literal(""), id]), unidade: z.union([z.literal(""), id]), litros: decimal(2, "Informe a cota em litros por mês.") })
  .refine((d) => (d.veiculo === "") !== (d.unidade === ""), "Escolha um veículo ou uma secretaria, não os dois.");
export const esquemaNota = z.object({
  fornecedor: id,
  numero: texto(1, 40, "Digite o número da nota."),
  inicio: data("Informe o início do período."),
  fim: data("Informe o fim do período."),
  valor: decimal(2, "Informe o valor da nota (ex.: 1.234,56)."),
  observacao: z.string().trim().max(300, "Use até 300 caracteres.").default(""),
});
export const esquemaPedidoServico = z.object({
  veiculo: id,
  descricao: texto(10, 500, "Descreva o problema (pelo menos 10 letras)."),
  urgencia: z.enum(["normal", "alta", "parado"]).default("normal"),
  oficinas: z.array(id).min(1, "Escolha de 1 a 5 oficinas.").max(5, "Escolha de 1 a 5 oficinas."),
});
export const esquemaEscolha = z.object({ cotacao: id, motivo: z.string().trim().max(300, "Use até 300 caracteres.").default("") });
export const esquemaOrcamento = z.object({
  cotacao: id,
  valor: decimal(2, "Informe o valor (ex.: 1.234,56)."),
  prazo: inteiro(365, "O prazo vai de 1 a 365 dias.").refine((n) => n >= 1, "O prazo vai de 1 a 365 dias."),
  observacao: z.string().trim().max(300, "Use até 300 caracteres.").default(""),
});
export const esquemaConclusao = z.object({ cotacao: id, data: data("Informe a data da conclusão.") });
export const esquemaCodigo = z.object({ codigo: z.string().trim().toUpperCase().regex(/^REQ-\d{4}-\d{4,}$/, "O código tem o formato REQ-2026-0001.") });
export const esquemaConfirmacao = esquemaCodigo.extend({
  odometro: inteiro(9999999, "Informe o hodômetro do veículo."),
  litros: decimal(3, "Informe os litros abastecidos."),
  preco: decimal(3, "Informe o preço por litro."),
  cpf: z.string().transform((v) => v.replace(/[.\-\s]/g, "")).pipe(z.string().regex(/^\d{11}$/, "O CPF tem 11 números.")),
  nome: texto(2, 60, "Digite o nome de quem recebeu o combustível."),
});
export const esquemaVinculo = z.object({ usuario: id, fornecedor: id });

/** Total do posto: litros × preço, em centavos inteiros, sem number com vírgula. */
export const totalEmReais = (litros: string, preco: string) => {
  const centavos = Math.round(Number(litros) * Number(preco) * 100);
  return `${Math.trunc(centavos / 100)},${String(centavos % 100).padStart(2, "0")}`;
};

/** Menor valor entre os orçamentos recebidos, ou null. */
export const menorValor = (valores: (number | null)[]) => {
  const v = valores.filter((x): x is number => x != null);
  return v.length ? Math.min(...v) : null;
};
