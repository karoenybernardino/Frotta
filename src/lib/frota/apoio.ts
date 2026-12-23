// Órgãos, fornecedores, contratos e regras de alerta (T96, T98, T99). Sem banco.
import { z } from "zod";
import { data, decimal, numeros, opcional, texto } from "./comum";

export const TIPOS_FORNECEDOR = { posto: "Posto", oficina: "Oficina", locadora: "Locadora", administradora: "Administradora" } as const;

export const ITENS_PRECO = {
  G: "Gasolina (litro)", E: "Etanol (litro)", D: "Diesel (litro)", N: "GNV (m³)", L: "Energia (kWh)",
  hora: "Hora de serviço", mes: "Mensalidade",
} as const;
export type ItemPreco = keyof typeof ITENS_PRECO;

export const esquemaOrgao = z.object({
  exercicio: z.coerce.number().int().min(2020, "Ano inválido.").max(2100, "Ano inválido."),
  codigo: z.string().trim().regex(/^\d{2}$/, "O código do órgão tem dois números."),
  nome: texto(2, 120, "Digite o nome do órgão."),
});

const secretaria = z.union([z.literal("").transform(() => null), z.guid()]);

export const esquemaUnidadeOrc = z.object({
  orgao_id: z.guid("Escolha o órgão."),
  codigo: z.string().trim().regex(/^\d{1,4}$/, "O código tem de um a quatro números."),
  nome: texto(2, 120, "Digite o nome da unidade."),
  tipo_adm: z.enum(["D", "I"]),
  unidade_id: secretaria,
});

export const esquemaVinculoUnidade = z.object({ id: z.guid(), unidade_id: secretaria });

const documento = { tipo_doc: z.enum(["1", "2"]), documento: numeros(/^\d+$/, "Digite o número do documento.") };
const tamanhoDoc = (d: { tipo_doc: "1" | "2"; documento: string }) => d.documento.length === (d.tipo_doc === "1" ? 14 : 11);
const DOC_ERRADO = { message: "O CNPJ tem 14 números e o CPF, 11.", path: ["documento"] };

export const esquemaFornecedor = z
  .object({
    tipo: z.enum(["posto", "oficina", "locadora", "administradora"]),
    ...documento,
    nome: texto(2, 60, "Digite o nome do fornecedor."),
    contato: opcional(50),
    telefone: opcional(15),
    email: z.union([z.literal(""), z.email("Use um e-mail como nome@empresa.com.br").max(60)]).default(""),
    observacao: opcional(200),
    endereco: opcional(120),
  })
  .refine(tamanhoDoc, DOC_ERRADO);

export const esquemaContrato = z
  .object({
    fornecedor_id: z.guid(),
    numero: texto(1, 15, "Digite o número do contrato."),
    inicio: data("Informe o início da vigência."),
    fim: data("Informe o fim da vigência."),
  })
  .refine((c) => c.fim >= c.inicio, { message: "A vigência termina antes de começar.", path: ["fim"] });

/** Lê os campos preco_G, preco_hora etc.; vazio é "sem preço". */
export function lerPrecos(dados: Record<string, unknown>): { erro: string } | { precos: Partial<Record<ItemPreco, string>> } {
  const precos: Partial<Record<ItemPreco, string>> = {};
  for (const item of Object.keys(ITENS_PRECO) as ItemPreco[]) {
    const valor = String(dados[`preco_${item}`] ?? "").trim();
    if (!valor) continue;
    const lido = decimal(3, `Preço de ${ITENS_PRECO[item]}: use o formato 6,129.`).safeParse(valor);
    if (!lido.success) return { erro: lido.error.issues[0]!.message };
    precos[item] = lido.data;
  }
  return { precos };
}

export const precosEmTexto = (precos: Partial<Record<ItemPreco, string>>) =>
  Object.entries(precos)
    .map(([item, v]) => `${ITENS_PRECO[item as ItemPreco]}: R$ ${v.replace(".", ",")}`)
    .join("; ") || "Sem preço informado";

export const esquemaAditivo = z.object({
  contrato_id: z.guid(),
  numero: texto(1, 15, "Digite o número do aditivo."),
  fim: data("Informe a nova data de término."),
  justificativa: texto(15, 300, "Escreva a justificativa (pelo menos 15 letras)."),
});

const dia = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/** Situação da vigência: vence em até 60 dias é aviso. */
export function situacaoVigencia(fim: string, hoje: string) {
  const d = dia(fim) - dia(hoje);
  if (d < 0) return { nivel: "erro" as const, texto: `Vencido há ${-d} ${d === -1 ? "dia" : "dias"}` };
  if (d <= 60) return { nivel: "aviso" as const, texto: d === 0 ? "Vence hoje" : `Vence em ${d} ${d === 1 ? "dia" : "dias"}` };
  return { nivel: "ok" as const, texto: "Vigente" };
}

// Padrões de docs/requisitos.md (quadro T98).
export const REGRAS = {
  intervalo_abastecimento: ["Intervalo mínimo entre abastecimentos do mesmo veículo", "horas", "12"],
  consumo_improvavel: ["Consumo improvável: abaixo de", "% da referência do modelo", "50"],
  consumo_atencao: ["Consumo em atenção: abaixo de", "% da referência", "70"],
  preco_anp: ["Preço acima da referência da ANP (município)", "% acima", "10"],
  hodometro_repetido: ["Hodômetro repetido", "abastecimentos seguidos", "3"],
  distancia_posto: ["Distância do posto cadastrado", "metros", "500"],
  manutencao_ano: ["Manutenção acumulada no ano", "% do valor de mercado", "30"],
  veiculo_parado: ["Veículo parado", "meses sem uso", "2"],
  cnh_meses: ["CNH vencendo", "meses antes", "3"],
  revisao_proxima: ["Revisão preventiva próxima", "% do intervalo do plano", "10"],
} as const;

/** Só grava o que difere do padrão. */
export function lerRegras(dados: Record<string, unknown>): { erro: string } | { limites: Record<string, string> } {
  const limites: Record<string, string> = {};
  for (const [chave, [rotulo, , padrao]] of Object.entries(REGRAS)) {
    const lido = decimal(2, `${rotulo}: digite um número maior que zero.`).safeParse(String(dados[chave] ?? ""));
    if (!lido.success) return { erro: lido.error.issues[0]!.message };
    if (lido.data !== padrao) limites[chave] = lido.data;
  }
  return { limites };
}
