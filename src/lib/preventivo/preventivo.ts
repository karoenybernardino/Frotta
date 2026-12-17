// Planos preventivos, pneus e veículo substituto (etapa 8d). Sem banco.
import { z } from "zod";
import { data, decimal, inteiro, texto } from "@/lib/frota/comum";

export const MEDIDAS = { km: "km", meses: "meses", horas: "horas" } as const;
export type Medida = keyof typeof MEDIDAS;

/** O sulco legal mínimo é 1,6 mm; abaixo de 3 mm já é hora de planejar a troca. */
export const SULCO_ILEGAL = 1.6;
export const SULCO_ATENCAO = 3;

const id = z.guid();
const leitura = (erro: string) => inteiro(9999999, erro);

export const esquemaPlano = z
  .object({
    veiculo: id,
    item: texto(2, 60, "Digite o item da revisão (ex.: troca de óleo)."),
    medido_em: z.enum(["km", "meses", "horas"], "Escolha como medir."),
    intervalo: inteiro(999999, "Informe o intervalo (de 1 em diante).").refine((n) => n >= 1, "Informe o intervalo (de 1 em diante)."),
    data: z.union([z.literal(""), data()]).default(""),
    leitura: z.union([z.literal(""), leitura("Informe a leitura da última revisão.")]).default(""),
  })
  .refine((d) => d.medido_em !== "meses" || d.data !== "", { message: "Informe a data da última revisão.", path: ["data"] })
  .refine((d) => d.medido_em === "meses" || d.leitura !== "", { message: "Informe a leitura (km ou horas) da última revisão.", path: ["leitura"] });

export const esquemaRevisao = z.object({ plano: id, data: data("Informe a data da revisão."), leitura: z.union([z.literal(""), leitura("Informe a leitura.")]).default("") });
export const esquemaHorimetro = z.object({ plano: id, leitura: leitura("Informe o horímetro.") });
export const esquemaIdSimples = z.object({ id });
export const esquemaPneu = z.object({
  veiculo: id,
  posicao: texto(1, 20, "Informe a posição (ex.: DE, DD, TE)."),
  fogo: texto(1, 20, "Informe o número de fogo."),
  marca: z.string().trim().max(60, "Use até 60 caracteres.").default(""),
  km: leitura("Informe o km do veículo."),
  sulco: decimal(2, "Informe o sulco em mm (ex.: 8,5)."),
});
export const esquemaSulco = z.object({ pneu: id, sulco: decimal(2, "Informe o sulco em mm (ex.: 4,5).") });
export const esquemaRodizio = z.object({ a: id, b: id });
export const esquemaSubstituicao = z.object({
  parado: id,
  substituto: id,
  motivo: texto(5, 200, "Informe o motivo (ex.: número da ordem de serviço)."),
  inicio: data("Informe quando começa."),
  fim: z.union([z.literal(""), data()]).default(""),
});
export const esquemaEncerrar = z.object({ id, data: data("Informe a data do fim.") });

const DIA = 86_400_000;
const somarMeses = (iso: string, meses: number) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + meses);
  return d;
};

export type LinhaPlano = { medido_em: string; intervalo: number; ultima_data: string | null; ultima_leitura: number | null; atual: number | null; hoje: string };

/** O alerta vem quando falta 10% do intervalo (docs/requisitos.md, alertas). */
export function situacaoPlano(p: LinhaPlano) {
  if (p.medido_em === "meses") {
    const falta = Math.round((somarMeses(p.ultima_data ?? p.hoje, p.intervalo).getTime() - new Date(`${p.hoje}T00:00:00Z`).getTime()) / DIA);
    const limite = Math.round(p.intervalo * 30 * 0.1);
    return { falta, unidade: "dias", ...nivel(falta, limite) };
  }
  if (p.atual == null) return { falta: null, unidade: p.medido_em, nivel: "neutro" as const, rotulo: "Sem leitura" };
  const falta = (p.ultima_leitura ?? 0) + p.intervalo - p.atual;
  return { falta, unidade: p.medido_em, ...nivel(falta, p.intervalo * 0.1) };
}
const nivel = (falta: number, limite: number) =>
  falta <= 0 ? { nivel: "erro" as const, rotulo: "Vencida" } : falta <= limite ? { nivel: "aviso" as const, rotulo: "Perto de vencer" } : { nivel: "ok" as const, rotulo: "Em dia" };

export const situacaoPneu = (sulco: number) =>
  sulco < SULCO_ILEGAL
    ? ({ nivel: "erro", rotulo: "Ilegal: trocar já" } as const)
    : sulco < SULCO_ATENCAO
      ? ({ nivel: "aviso", rotulo: "Troca em breve" } as const)
      : ({ nivel: "ok", rotulo: "Bom" } as const);
