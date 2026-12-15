// Requerimento de correção de dado enviado (etapa 6b): campos, esquemas e comparação. Sem banco.
import { z } from "zod";
import { cpfValido, fecharNumeros } from "@/lib/abastecimento/abastecimento";
import { data, decimal, inteiro, numeros, texto } from "@/lib/frota/comum";

export type TabelaCorrigivel = "994" | "995";
export type Campo = { nome: string; rotulo: string; tipo: "data" | "inteiro" | "decimal" | "cpf" | "texto"; casas?: 2 | 3 };

/** Os campos que esta tela corrige. Fornecedor e oficina têm cadeado no layout e não entram. */
export const CAMPOS: Record<TabelaCorrigivel, Campo[]> = {
  "994": [
    { nome: "data", rotulo: "Data do abastecimento", tipo: "data" },
    { nome: "odometro", rotulo: "Hodômetro (km)", tipo: "inteiro" },
    { nome: "quantidade", rotulo: "Litros", tipo: "decimal", casas: 3 },
    { nome: "preco_unitario", rotulo: "Preço por litro (R$)", tipo: "decimal", casas: 2 },
    { nome: "valor_total", rotulo: "Valor total (R$)", tipo: "decimal", casas: 2 },
    { nome: "cpf_responsavel", rotulo: "CPF do servidor", tipo: "cpf" },
    { nome: "nome_responsavel", rotulo: "Nome do servidor", tipo: "texto" },
  ],
  "995": [
    { nome: "odometro", rotulo: "Hodômetro (km)", tipo: "inteiro" },
    { nome: "valor_total", rotulo: "Valor total (R$)", tipo: "decimal", casas: 2 },
    { nome: "descricao", rotulo: "Serviço feito", tipo: "texto" },
  ],
};

const motivo = texto(20, 500, "Explique o motivo (pelo menos 20 letras).");
const odometro = inteiro(999999, "O SIM aceita hodômetro até 999.999 km.");
const total = decimal(2, "Digite o total como 264,41.");

export const ESQUEMAS = {
  "994": z.object({
    id: z.guid(),
    motivo,
    data: data("Informe a data do abastecimento."),
    odometro,
    quantidade: decimal(3, "Digite a quantidade como 40,123 (até 3 casas)."),
    preco_unitario: decimal(2, "Digite o preço como 6,59 (até 2 casas)."),
    valor_total: total,
    cpf_responsavel: numeros(/^\d{11}$/, "O CPF tem 11 números.").refine(cpfValido, "O CPF não é válido. Confira os números."),
    nome_responsavel: texto(2, 60, "Digite o nome do servidor que abasteceu."),
  }),
  "995": z.object({ id: z.guid(), motivo, odometro, valor_total: total, descricao: texto(1, 255, "Descreva o serviço feito.") }),
} as const;

export const esquemaTabela = z.enum(["994", "995"]);

/** Valor do banco ou do formulário em texto comparável: número com as casas do campo. */
const normal = (c: Campo, v: unknown) => {
  const t = String(v ?? "").trim();
  if (c.tipo === "inteiro") return String(Number(t));
  if (c.tipo === "decimal") return Number(t).toFixed(c.casas);
  return c.tipo === "data" ? t.slice(0, 10) : t;
};

/** Só o que mudou, em texto, pronto para o banco. Vazio se nada mudou. */
export function diferencas(tabela: TabelaCorrigivel, antes: Record<string, unknown>, novo: Record<string, unknown>): Record<string, string> {
  const mudou: Record<string, string> = {};
  for (const c of CAMPOS[tabela]) {
    if (normal(c, antes[c.nome]) !== normal(c, novo[c.nome])) mudou[c.nome] = normal(c, novo[c.nome]);
  }
  return mudou;
}

/** O 994 fecha litros × preço = total antes de ir ao banco. */
export function conferirTotal994(d: { quantidade: string; preco_unitario: string; valor_total: string }) {
  const r = fecharNumeros(d);
  return "erro" in r ? r.erro : null;
}

/** CPF só com os três dígitos do meio: o requerimento circula fora do sistema. */
export const cpfMascarado = (cpf: string) => `***.${cpf.slice(3, 6)}.***-**`;

export const SITUACOES_CORRECAO = {
  registrada: ["aviso", "Registrada, falta protocolar"],
  protocolada: ["aviso", "Protocolada no TCE"],
  aceita: ["ok", "Aceita pelo TCE"],
  recusada: ["erro", "Recusada pelo TCE"],
  retirada: ["neutro", "Retirada"],
} as const;

export const esquemaProtocolo = z.object({
  id: z.guid(),
  protocolo: texto(3, 40, "Digite o número do protocolo do TCE (3 a 40 caracteres)."),
  data: data("Informe a data do protocolo."),
});
export const esquemaResposta = z.object({
  id: z.guid(),
  aceita: z.enum(["sim", "nao"], "Escolha a resposta do TCE."),
  obs: texto(10, 500, "Resuma a resposta do TCE (pelo menos 10 letras)."),
});
export const esquemaDesistir = z.object({ id: z.guid(), motivo: texto(10, 300, "Explique o motivo (pelo menos 10 letras).") });
