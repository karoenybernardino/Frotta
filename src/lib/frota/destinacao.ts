// Destinação (992), baixa (993) e virada de exercício. Sem banco: as travas são do banco.
import { z } from "zod";
import { codigos, FINALIDADES, MOTIVOS_BAIXA } from "@/lib/sim/dominios";
import { data, inteiro } from "./comum";

const hodometro = inteiro(999999, "O hodômetro tem até 6 números.");
const finalidade = z.enum(codigos(FINALIDADES), "Escolha a finalidade.");
const talvez = <T extends z.ZodType>(esquema: T) => z.union([z.literal("").transform(() => null), esquema]).default(null);

export const esquemaDestinacao = z.object({
  veiculo_id: z.guid("Escolha o veículo."),
  uo_id: z.guid("Escolha a unidade orçamentária."),
  data: data("Informe a data de inclusão."),
  odometro: hodometro,
  finalidade,
  rateio: z.stringbool().default(false),
});

export const esquemaBaixa = z.object({
  destinacao_id: z.guid(),
  motivo: z.enum(codigos(MOTIVOS_BAIXA), "Escolha o motivo."),
  data: data("Informe a data da baixa."),
  odometro: hodometro,
  nova_uo: talvez(z.guid()),
  nova_finalidade: talvez(finalidade),
});

/** Motivos que servem para o vínculo do veículo (o banco confere de novo). */
export function motivosDe(vinculacao: string) {
  const exige: Record<string, string> = { "1": "L", "4": "C", "5": "P", "6": "P" };
  return Object.entries(MOTIVOS_BAIXA).filter(([m]) => !exige[m] || exige[m] === vinculacao);
}

/** Campos km_<id da destinação> da virada. */
export function lerVirada(dados: Record<string, unknown>): { erro: string } | { itens: { destinacao_id: string; odometro: number }[] } {
  const itens: { destinacao_id: string; odometro: number }[] = [];
  for (const [campo, valor] of Object.entries(dados)) {
    if (!campo.startsWith("km_")) continue;
    const lido = hodometro.safeParse(String(valor));
    if (!lido.success) return { erro: "Preencha o hodômetro de todos os veículos." };
    itens.push({ destinacao_id: campo.slice(3), odometro: lido.data });
  }
  return { itens };
}
