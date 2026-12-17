// Condutores e termo de transferência (etapa 8a): rótulos, esquemas e situação da CNH. Sem banco.
import { z } from "zod";
import { cpfValido } from "@/lib/abastecimento/abastecimento";
import { data, numeros, texto } from "@/lib/frota/comum";

export const VINCULOS = { efetivo: "Efetivo", comissionado: "Comissionado", terceirizado: "Terceirizado" } as const;
export const CATEGORIAS_CNH = ["A", "B", "AB", "C", "D", "E"] as const;
export const CURSOS = { escolar: "Transporte escolar", ambulancia: "Emergência (ambulância)", coletivo: "Transporte coletivo" } as const;

export const COMBUSTIVEL_NIVEL = { cheio: "Cheio", "3/4": "3/4", meio: "Meio", "1/4": "1/4", reserva: "Reserva" } as const;
export const ITENS = {
  crlv: "CRLV",
  chave_reserva: "Chave reserva",
  estepe: "Estepe",
  macaco: "Macaco",
  triangulo: "Triângulo",
  extintor: "Extintor",
} as const;
export const TIPOS_TRANSFERENCIA = { definitiva: "Definitiva", temporaria: "Temporária" } as const;
export const SITUACOES_TRANSFERENCIA = {
  aguardando: ["aviso", "Aguardando quem recebe"],
  concluida: ["ok", "Concluída"],
  cancelada: ["neutro", "Cancelada"],
} as const;

/** 123.456.789-09 vira ***.456.789-**: só o meio, que o banco entrega sem o CPF inteiro. */
export const cpfPorMeio = (meio: string) => `***.${meio.slice(0, 3)}.${meio.slice(3, 6)}-**`;
export const cnhPorFinal = (final: string) => `*******${final}`;

const AVISO_DIAS = 90;
const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);

/** CNH vencida bloqueia escala, reserva, aprovação e saída; até 90 dias antes avisa. */
export function situacaoCnh(validade: string, hoje: string): { nivel: "ok" | "aviso" | "erro"; texto: string; vencida: boolean } {
  const falta = dias(hoje, validade);
  if (falta < 0) return { nivel: "erro", texto: "CNH vencida", vencida: true };
  if (falta <= AVISO_DIAS) return { nivel: "aviso", texto: falta === 0 ? "CNH vence hoje" : `CNH vence em ${falta} dia${falta === 1 ? "" : "s"}`, vencida: false };
  return { nivel: "ok", texto: "CNH em dia", vencida: false };
}

const unidade = z.guid("Escolha a secretaria.");

export const esquemaCondutor = z
  .object({
    id: z.union([z.literal(""), z.guid()]).default(""),
    unidade,
    nome: texto(3, 60, "Digite o nome completo."),
    matricula: numeros(/^\d{3,10}$/, "A matrícula tem de 3 a 10 números."),
    vinculo: z.enum(Object.keys(VINCULOS) as [keyof typeof VINCULOS, ...(keyof typeof VINCULOS)[]], "Escolha o vínculo."),
    cpf: numeros(/^\d{11}$/, "O CPF tem 11 números.").refine(cpfValido, "O CPF não é válido. Confira os números."),
    rg: texto(3, 15, "Digite o RG."),
    cnh: numeros(/^\d{11}$/, "O número da CNH tem 11 números."),
    categoria: z.enum(CATEGORIAS_CNH, "Escolha a categoria da CNH."),
    primeira: data("Informe a data da primeira habilitação."),
    validade: data("Informe a validade da CNH."),
    cursos: z.array(z.enum(Object.keys(CURSOS) as [keyof typeof CURSOS, ...(keyof typeof CURSOS)[]])).default([]),
    usuario: z.union([z.literal(""), z.guid()]).default(""),
    ativo: z.enum(["sim", "nao"]).default("sim"),
  })
  .refine((d) => d.validade > d.primeira, { message: "A validade precisa ser depois da primeira habilitação.", path: ["validade"] });

export const esquemaTransferencia = z
  .object({
    veiculo: z.guid("Escolha o veículo."),
    de: unidade,
    para: unidade,
    data: data("Informe a data da transferência."),
    tipo: z.enum(["definitiva", "temporaria"], "Escolha o tipo."),
    volta: z.union([z.literal(""), data()]).default(""),
    ato: texto(3, 40, "Digite o ato que autoriza (portaria, ofício)."),
    recebedor: z.guid("Escolha quem recebe."),
    odometro: z.string().trim().regex(/^\d{1,6}$/, "Digite o hodômetro em km (até 6 números)."),
    combustivel: z.enum(Object.keys(COMBUSTIVEL_NIVEL) as [keyof typeof COMBUSTIVEL_NIVEL, ...(keyof typeof COMBUSTIVEL_NIVEL)[]], "Escolha o nível do tanque."),
    itens: z.array(z.enum(Object.keys(ITENS) as [keyof typeof ITENS, ...(keyof typeof ITENS)[]])).default([]),
    avarias: texto(8, 300, "Descreva as avarias (ou escreva: sem avarias)."),
    motivo: texto(10, 300, "Explique o motivo (pelo menos 10 letras)."),
  })
  .refine((d) => d.de !== d.para, { message: "A secretaria nova é a mesma de hoje. Escolha outra.", path: ["para"] })
  .refine((d) => (d.tipo === "temporaria") === (d.volta !== ""), { message: "Informe a data de volta só na transferência temporária.", path: ["volta"] })
  .refine((d) => d.volta === "" || d.volta > d.data, { message: "A volta precisa ser depois da transferência.", path: ["volta"] });

export const esquemaMotivo = z.object({ id: z.guid(), motivo: texto(10, 300, "Explique o motivo (pelo menos 10 letras).") });
export const esquemaId = z.object({ id: z.guid() });
