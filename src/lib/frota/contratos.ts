// Locação (990), cessão (991), leituras e franquia de km. Sem banco.
import { z } from "zod";
import { codigos, FORMAS_COBRANCA, TIPOS_DOC } from "@/lib/sim/dominios";
import { data, decimal, inteiro, numeros, opcional, texto } from "./comum";

const cpf = numeros(/^\d{11}$/, "O CPF tem 11 números.");
const simNao = z.stringbool().default(false);
const talvezData = z.union([z.literal("").transform(() => null), data()]).default(null);

export const esquemaLocacao = z
  .object({
    veiculo_id: z.guid("Escolha o veículo."),
    numero: texto(1, 15, "Digite o número do contrato."),
    data_contrato: data("Informe a data do contrato."),
    cpf_gestor: cpf,
    tipo_doc_locador: z.enum(codigos(TIPOS_DOC)),
    doc_locador: numeros(/^\d+$/, "Digite o documento do locador."),
    nome_locador: texto(2, 60, "Digite o nome do locador."),
    forma_cobranca: z.enum(codigos(FORMAS_COBRANCA)),
    custo_unitario: decimal(2, "Digite o custo como 9.800,00."),
    franquia_km: z.union([z.literal("").transform(() => null), inteiro(999999, "Franquia inválida.").pipe(z.number().min(1, "Franquia inválida."))]).default(null),
    inclui_manutencao: simNao,
    inclui_motorista: simNao,
    inclui_combustivel: simNao,
    fim: talvezData,
    ja_no_sim: simNao,
  })
  .refine((l) => l.doc_locador.length === (l.tipo_doc_locador === "1" ? 14 : 11), { message: "O CNPJ tem 14 números e o CPF, 11.", path: ["doc_locador"] })
  .refine((l) => !l.fim || l.fim >= l.data_contrato, { message: "O contrato termina antes de começar.", path: ["fim"] });

export const esquemaCessao = z
  .object({
    veiculo_id: z.guid("Escolha o veículo."),
    numero: texto(1, 15, "Digite o número do termo."),
    data_termo: data("Informe a data do termo."),
    quem_cedeu: texto(2, 60, "Digite quem cedeu."),
    municipio_cedente: opcional(3).pipe(z.string().regex(/^(\d{3})?$/, "O código do município tem três números.")),
    inicio: data("Informe o início da vigência."),
    fim_previsto: data("Informe o fim previsto."),
    cpf_cessionario: cpf,
    nome_cessionario: texto(2, 60, "Digite o nome do responsável."),
    objeto: texto(5, 255, "Descreva o objeto da cessão."),
    ja_no_sim: simNao,
  })
  .refine((c) => c.fim_previsto >= c.inicio, { message: "A vigência termina antes de começar.", path: ["fim_previsto"] });

export const esquemaLeitura = z.object({
  veiculo_id: z.guid(),
  data: data("Informe o dia da leitura."),
  odometro: inteiro(999999, "O hodômetro tem até 6 números."),
});

export type Leitura = { data: string; odometro: number };

/** Última leitura do mês menos a última antes dele (ou a do cadastro). Sem leitura no mês: null. */
export function kmNoMes(leituras: Leitura[], anoMes: string, inicial: number) {
  const mes = (l: Leitura) => l.data.slice(0, 7).replace("-", "");
  const maior = (lista: Leitura[]) => Math.max(...lista.map((l) => l.odometro));
  const doMes = leituras.filter((l) => mes(l) === anoMes);
  if (!doMes.length) return null;
  const antes = leituras.filter((l) => mes(l) < anoMes);
  return Math.max(0, maior(doMes) - (antes.length ? maior(antes) : inicial));
}

export function franquia(km: number | null, limite: number | null) {
  if (km === null) return { nivel: "neutro" as const, texto: "Sem leitura no mês" };
  const milhar = (n: number) => n.toLocaleString("pt-BR");
  if (limite === null) return { nivel: "ok" as const, texto: `${milhar(km)} km` };
  return km > limite
    ? { nivel: "erro" as const, texto: `${milhar(km)} km, ${milhar(km - limite)} acima` }
    : { nivel: "ok" as const, texto: `${milhar(km)} de ${milhar(limite)} km` };
}
