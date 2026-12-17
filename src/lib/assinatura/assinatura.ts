// Assinatura com a senha do FROTTA (etapa 8f): esquemas e rótulos. Sem banco.
import { z } from "zod";
import { data, texto } from "@/lib/frota/comum";

export const SITUACOES = {
  pendente: ["aviso", "Esperando assinar"],
  assinada: ["ok", "Assinada"],
  recusada: ["erro", "Recusada"],
  cancelada: ["neutro", "Cancelada"],
} as const;

/** Assinar em lote: até este tanto de uma vez. */
export const MAX_LOTE = 20;

export const esquemaPedirAssinatura = z.object({
  documento: z.guid("Escolha o documento."),
  assinantes: z.array(z.guid()).min(1, "Escolha quem assina.").max(10, "Escolha até 10 pessoas."),
  prazo: z.union([z.literal(""), data()]).default(""),
  recado: z.string().trim().max(300, "Use até 300 caracteres.").default(""),
});

export const esquemaAssinar = z.object({
  ids: z.array(z.guid()).min(1, "Marque o que vai assinar.").max(MAX_LOTE, `Assine até ${MAX_LOTE} documentos por vez.`),
  cargo: texto(2, 80, "Informe o seu cargo."),
  senha: z.string().min(1, "Digite a sua senha.").max(200, "Digite a sua senha."),
});

export const esquemaRecusar = z.object({ id: z.guid(), motivo: texto(10, 300, "Explique o motivo (pelo menos 10 letras).") });
export const esquemaCancelarAssinatura = z.object({ id: z.guid() });

/** Código impresso: 0A1B-2C3D-4E5F, com ou sem hífen e em qualquer caixa. */
export function codigoDeConferencia(v: string) {
  const limpo = v.replace(/[^0-9a-f]/gi, "").toUpperCase();
  return limpo.length === 12 ? `${limpo.slice(0, 4)}-${limpo.slice(4, 8)}-${limpo.slice(8)}` : null;
}
