// Tanque próprio de combustível (etapa 8d). Sem banco.
import { z } from "zod";
import { data, decimal, inteiro, texto } from "@/lib/frota/comum";

export const COMBUSTIVEIS_TANQUE = { G: "Gasolina", E: "Etanol", D: "Diesel" } as const;
export const TIPOS_MOVIMENTO = { entrada: "Entrada por compra", saida: "Saída para veículo", transferencia: "Transferência", ajuste: "Ajuste de estoque" } as const;

const id = z.guid();
const vazioOuDecimal = z.union([z.literal(""), decimal(3, "Informe o mínimo em litros.")]).default("");

export const esquemaTanque = z.object({
  nome: texto(2, 60, "Digite o nome do tanque."),
  local: z.string().trim().max(80, "Use até 80 caracteres.").default(""),
  combustivel: z.enum(["G", "E", "D"], "Escolha o combustível."),
  capacidade: decimal(3, "Informe a capacidade em litros."),
  minimo: vazioOuDecimal,
});
export const esquemaEntrada = z.object({
  tanque: id,
  data: data("Informe a data da entrega."),
  litros: decimal(3, "Informe os litros."),
  preco: decimal(3, "Informe o preço por litro."),
  nota: texto(1, 30, "Informe o número da nota fiscal."),
  empenho: z.string().trim().max(20, "Use até 20 caracteres.").default(""),
  fornecedor: id,
});
export const esquemaSaida = z.object({ tanque: id, veiculo: id, litros: decimal(3, "Informe os litros."), odometro: inteiro(999999, "Informe o hodômetro do veículo.") });
export const esquemaTransferencia = z.object({ origem: id, destino: id, litros: decimal(3, "Informe os litros.") }).refine((d) => d.origem !== d.destino, {
  message: "Escolha dois tanques diferentes.",
  path: ["destino"],
});
export const esquemaAjuste = z.object({
  tanque: id,
  medicao: z.string().trim().transform((v) => (v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v)).pipe(z.string().regex(/^\d{1,9}(\.\d{1,3})?$/, "Informe a medição em litros.")),
  justificativa: texto(20, 300, "Conte o motivo com pelo menos 20 letras."),
});

/** Diferença entre a medição real e o saldo do sistema. Acima de 2% o controle interno é avisado. */
export function diferencaAjuste(saldo: number, medicao: number) {
  const dif = medicao - saldo;
  const pct = saldo > 0 ? (Math.abs(dif) / saldo) * 100 : dif === 0 ? 0 : 100;
  return { dif, pct, acima: pct > 2 };
}

export const situacaoTanque = (saldo: number, minimo: number) =>
  saldo <= 0 ? ({ nivel: "erro", rotulo: "Vazio" } as const) : saldo <= minimo ? ({ nivel: "aviso", rotulo: "Estoque baixo" } as const) : ({ nivel: "ok", rotulo: "Normal" } as const);
