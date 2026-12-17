// Suporte, comunicados e faturamento (etapa 8g): rótulos e esquemas. Sem banco.
import { z } from "zod";
import { decimal, data, texto } from "@/lib/frota/comum";
import { prazoDeEnvio } from "@/lib/sim/prazo";

export const TEMAS = {
  sim: "Envio ao SIM", acesso: "Acesso", frota: "Frota", combustivel: "Combustível", manutencao: "Manutenção", multas: "Multas", relatorios: "Relatórios", outro: "Outro",
} as const;
export const URGENCIAS = { normal: "Normal", alta: "Alta", parado: "Parado: ninguém consegue usar" } as const;
export const SITUACOES_CHAMADO = { aberto: ["aviso", "Esperando a equipe"], respondido: ["ok", "Respondido"], encerrado: ["neutro", "Encerrado"] } as const;
export const TIPOS_COMUNICADO = { manutencao: "Manutenção programada", novidade: "Novidade do sistema", sim: "Prazo ou leiaute do SIM", cobranca: "Cobrança", outro: "Outro" } as const;
export const HORAS_ACESSO = { "1": "1 hora", "4": "4 horas", "24": "1 dia" } as const;

/** SUP-0044 */
export const protocoloChamado = (numero: number) => `SUP-${String(numero).padStart(4, "0")}`;

const chaves = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const esquemaChamado = z.object({
  tema: z.enum(chaves(TEMAS), "Escolha o assunto."),
  urgencia: z.enum(chaves(URGENCIAS), "Escolha a urgência."),
  assunto: texto(3, 120, "Digite o assunto (pelo menos 3 letras)."),
  texto: texto(5, 2000, "Conte o que aconteceu (pelo menos 5 letras)."),
});
export const esquemaMensagem = z.object({ chamado: z.guid(), texto: texto(1, 2000, "Escreva a mensagem.") });
export const esquemaEncerrar = z.object({ chamado: z.guid(), solucao: texto(3, 500, "Conte o que resolveu (pelo menos 3 letras).") });
export const esquemaPedirAcesso = z.object({
  chamado: z.guid(),
  motivo: texto(3, 300, "Escreva por que precisa entrar."),
  horas: z.enum(chaves(HORAS_ACESSO), "Escolha por quanto tempo."),
});
export const esquemaDecidirAcesso = z.object({ id: z.guid(), decisao: z.enum(["autorizar", "recusar"]) });
export const esquemaId = z.object({ id: z.guid() });

export const esquemaComunicado = z.object({
  titulo: texto(3, 120, "Digite o título (pelo menos 3 letras)."),
  tipo: z.enum(chaves(TIPOS_COMUNICADO), "Escolha o tipo."),
  para: z.union([z.literal(""), z.guid()]).default(""),
  mensagem: texto(10, 2000, "Escreva a mensagem (pelo menos 10 letras)."),
});

export const esquemaFatura = z.object({
  entidade: z.guid("Escolha o cliente."),
  competencia: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, "Informe o mês de competência."),
  nota: texto(1, 40, "Informe o número da nota fiscal."),
  valor: decimal(2, "Informe um valor maior que zero."),
  vencimento: data("Informe o vencimento."),
});
export const esquemaRecebimento = z.object({ id: z.guid(), data: data("Informe a data do recebimento.") });
export const esquemaCancelarFatura = z.object({ id: z.guid(), motivo: texto(10, 300, "Explique o motivo (pelo menos 10 letras).") });

/** "2026-11" -> 202611 */
export const competenciaNumero = (v: string) => Number(v.replace("-", ""));

export type FaturaSituacao = "a_vencer" | "em_atraso" | "paga" | "cancelada";
/** Em atraso não é guardado: nasce da data de vencimento e do dia de hoje. */
export function situacaoFatura(f: { situacao: string; vencimento: string }, hoje: string): FaturaSituacao {
  if (f.situacao === "paga" || f.situacao === "cancelada") return f.situacao;
  return f.vencimento < hoje ? "em_atraso" : "a_vencer";
}

export type EnvioSituacao = "entregue" | "fechado" | "atrasado" | "em_dia";
/** Quem ainda não fechou o mês fica "Em dia" até o prazo do SIM passar, e "Atrasado" depois. */
export function situacaoEnvio(s: string | null, referencia: string, hoje: string): EnvioSituacao {
  if (s === "entregue") return "entregue";
  if (s === "fechado") return "fechado";
  return hoje > prazoDeEnvio(referencia) ? "atrasado" : "em_dia";
}
