// Lançamento de abastecimento (994): esquema do formulário e o fechamento dos números. Sem banco.
// As travas de hodômetro, tanque, combustível, destinação e pagamento são do banco (supabase/migrations/…abastecimento).
import { z } from "zod";
import { calcularTotal, totalConfere } from "@/lib/sim/cruzar";
import { codigos, COMBUSTIVEIS_994, PAGAMENTOS, UNIDADES_MEDIDA } from "@/lib/sim/dominios";
import { data, decimal, inteiro, numeros, opcional, texto } from "@/lib/frota/comum";

/** CPF com os dois dígitos conferidos. */
export function cpfValido(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10;
  };
  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
}

/** Texto decimal com exatamente `casas` casas: "40.1" vira "40.100". */
export function fixar(valor: string, casas: 2 | 3) {
  const [inteira = "0", fracao = ""] = valor.split(".");
  return `${inteira}.${fracao.padEnd(casas, "0")}`;
}

const talvez = <T extends z.ZodType>(esquema: T) => z.union([z.literal("").transform(() => null), esquema]).default(null);

export const esquemaAbastecimento = z.object({
  veiculo_id: z.guid("Escolha o veículo."),
  data: data("Informe a data do abastecimento."),
  hora: talvez(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a hora como 14:30.")),
  odometro: inteiro(999999, "O SIM aceita hodômetro até 999.999 km."),
  combustivel: z.enum(codigos(COMBUSTIVEIS_994), "Escolha o combustível."),
  unidade_medida: z.enum(codigos(UNIDADES_MEDIDA)).default("1"),
  quantidade: decimal(3, "Digite a quantidade como 40,123 (até 3 casas)."),
  preco_unitario: decimal(2, "Digite o preço como 6,59 (até 2 casas)."),
  valor_total: talvez(decimal(2, "Digite o total como 264,41.")),
  tipo_pagamento: z.enum(codigos(PAGAMENTOS), "Escolha a forma de pagamento."),
  fornecedor_id: z.guid("Escolha o fornecedor."),
  cpf_responsavel: numeros(/^\d{11}$/, "O CPF tem 11 números.").refine(cpfValido, "O CPF não é válido. Confira os números."),
  nome_responsavel: texto(2, 60, "Digite o nome do servidor que abasteceu."),
  empenho: opcional(20),
});
export type DadosAbastecimento = z.infer<typeof esquemaAbastecimento>;

/** Padroniza quantidade (3 casas) e preço (2) e fecha o total: o digitado deve bater com litros × preço. */
export function fecharNumeros(d: Pick<DadosAbastecimento, "quantidade" | "preco_unitario" | "valor_total">):
  { erro: string } | { quantidade: string; preco_unitario: string; valor_total: string } {
  const quantidade = fixar(d.quantidade, 3);
  const preco_unitario = fixar(d.preco_unitario, 2);
  const calculado = calcularTotal(quantidade, preco_unitario);
  if (calculado === null) return { erro: "Confira a quantidade e o preço." };
  const valor_total = d.valor_total ? fixar(d.valor_total, 2) : calculado;
  if (!totalConfere(quantidade, preco_unitario, valor_total)) {
    return { erro: `O total não bate com quantidade × preço (R$ ${calculado.replace(".", ",")}). Confira a nota.` };
  }
  return { quantidade, preco_unitario, valor_total };
}

/** Mês da remessa de uma data: 2026-03-10 vira 202603. */
export const referenciaDe = (iso: string) => iso.slice(0, 7).replace("-", "");

/** Consumo em km/l entre duas leituras: quilômetros rodados desde o abastecimento anterior ÷ litros deste. */
export const consumo = (km: number, litros: number) => (litros > 0 && km > 0 ? km / litros : null);
