// Caixa de entrada (etapa 8f): tipos, situações e esquemas. Sem banco.
import { z } from "zod";
import { data, texto } from "@/lib/frota/comum";

export const TIPOS = { compra: "Pedido de compra", servico: "Pedido de serviço", informacao: "Pedido de informação", documento: "Documento" } as const;
export const PRIORIDADES = { normal: "Normal", alta: "Alta", urgente: "Urgente" } as const;
export const SITUACOES = {
  novo: ["aviso", "Novo"],
  em_analise: ["aviso", "Em análise"],
  despachado: ["neutro", "Despachado"],
  devolvido: ["aviso", "Devolvido"],
  concluido: ["ok", "Concluído"],
} as const;
export const ACOES_MOVIMENTO = { enviado: "Enviou", analisando: "Passou a analisar", despachado: "Despachou", devolvido: "Devolveu", concluido: "Concluiu" } as const;

const opcional = z.union([z.literal(""), data()]).default("");
// Para quem: "p:<pessoa>" ou "u:<secretaria>".
const destino = z.string().regex(/^[pu]:[0-9a-f-]{36}$/i, "Escolha quem recebe.");

export const esquemaPedido = z.object({
  tipo: z.enum(Object.keys(TIPOS) as [keyof typeof TIPOS, ...(keyof typeof TIPOS)[]], "Escolha o tipo."),
  para: destino,
  prioridade: z.enum(["normal", "alta", "urgente"]).default("normal"),
  assunto: texto(3, 120, "Digite o assunto (pelo menos 3 letras)."),
  detalhes: texto(10, 1000, "Explique o pedido (pelo menos 10 letras)."),
  prazo: opcional,
  precisa_ate: opcional,
  veiculo: z.union([z.literal(""), z.guid()]).default(""),
});

export const esquemaTratar = z.object({
  id: z.guid(),
  acao: z.enum(["analisar", "despachar", "devolver", "concluir"], "Escolha o que fazer."),
  para: z.union([z.literal(""), z.guid()]).default(""),
  comentario: z.string().trim().max(500, "Use até 500 caracteres.").default(""),
});

/** "p:abc" vira { pessoa: "abc", unidade: null }. */
export const destinoDe = (v: string) => ({ pessoa: v.startsWith("p:") ? v.slice(2) : null, unidade: v.startsWith("u:") ? v.slice(2) : null });
