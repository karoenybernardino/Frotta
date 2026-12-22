// Uso dos veículos (etapa 8a): solicitação, reserva e garagem. Esquemas e rótulos, sem banco.
import { z } from "zod";
import { data, inteiro, opcional, texto } from "@/lib/frota/comum";

export const TIPOS_PEDIDO = {
  passeio: "Passeio",
  caminhonete: "Caminhonete",
  van: "Van",
  onibus: "Ônibus",
  caminhao: "Caminhão",
  ambulancia: "Ambulância",
  maquina: "Máquina",
} as const;

export const ESPECIAIS = {
  fora_municipio: "Viagem fora do município",
  fim_de_semana: "Sábado ou domingo",
  fora_expediente: "Fora do expediente (saída antes das 07:00 ou volta depois das 17:30)",
} as const;

export const SITUACOES_PEDIDO = {
  em_autorizacao: ["aviso", "Aguardando autorização especial"],
  aguardando: ["aviso", "Aguardando análise"],
  aprovada: ["ok", "Aprovada"],
  recusada: ["erro", "Recusada"],
  cancelada: ["neutro", "Cancelada"],
} as const;

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe a hora como 08:30.");

const motivo = texto(10, 300, "Explique o motivo (pelo menos 10 letras).");

export const esquemaPedido = z
  .object({
    unidade: z.guid("Escolha a secretaria."),
    finalidade: texto(3, 60, "Diga a finalidade da viagem."),
    data: data("Informe a data da saída."),
    saida: hora,
    data_volta: data("Informe a data da volta."),
    volta: hora,
    origem: texto(2, 60, "Diga de onde o veículo sai."),
    percurso: texto(8, 200, "Descreva o percurso (pelo menos 8 letras)."),
    km: inteiro(99999, "Digite os km estimados (1 a 99999).").refine((n) => n > 0, "Digite os km estimados (1 a 99999)."),
    justificativa: texto(20, 400, "Explique a necessidade (pelo menos 20 letras)."),
    fora: z.enum(["sim", "nao"]).default("nao"),
    passageiros: inteiro(60, "Informe de 1 a 60 passageiros.").refine((n) => n > 0, "Informe de 1 a 60 passageiros."),
    paciente: z.enum(["sim", "nao"], "Diga se é viagem de paciente ou acompanhante."),
    nomes: opcional(600),
    tipo: z.enum(Object.keys(TIPOS_PEDIDO) as [keyof typeof TIPOS_PEDIDO, ...(keyof typeof TIPOS_PEDIDO)[]], "Escolha o tipo de veículo."),
    responsavel: texto(3, 80, "Diga quem recebe no destino."),
    carga: opcional(120),
    motorista: z.enum(["sim", "nao"]).default("sim"),
    acessibilidade: z.enum(["sim", "nao"]).default("nao"),
  })
  .refine((d) => d.paciente === "sim" || (d.nomes ?? "").length >= 5, { message: "Escreva o nome de quem vai.", path: ["nomes"] })
  .refine((d) => d.paciente === "nao" || !d.nomes, { message: "Viagem de paciente não leva nomes.", path: ["nomes"] })
  .refine((d) => `${d.data_volta}T${d.volta}` > `${d.data}T${d.saida}`, { message: "A volta precisa ser depois da saída.", path: ["volta"] });

export const esquemaAutorizacao = z.object({
  id: z.guid(),
  decisao: z.enum(["sim", "nao"], "Escolha autorizar ou não."),
  obs: texto(15, 300, "Escreva a justificativa (pelo menos 15 letras)."),
});
export const esquemaRecusa = z.object({ id: z.guid(), motivo });
export const esquemaAprovar = z.object({ id: z.guid(), veiculo: z.guid("Escolha o veículo."), condutor: z.guid("Escolha o motorista.") });
export const esquemaCancelar = z.object({ id: z.guid(), motivo });

export const esquemaReserva = z
  .object({
    veiculo: z.guid("Escolha o veículo."),
    condutor: z.guid("Escolha o motorista."),
    data: data("Informe a data."),
    inicio: hora,
    fim: hora,
    passageiros: inteiro(60, "Informe de 1 a 60 passageiros.").refine((n) => n > 0, "Informe de 1 a 60 passageiros."),
    destino: texto(3, 200, "Diga o destino."),
    motivo: texto(5, 400, "Diga o motivo (pelo menos 5 letras)."),
  })
  .refine((d) => d.fim > d.inicio, { message: "O fim precisa ser depois do início.", path: ["fim"] });

export const esquemaTroca = z.object({ id: z.guid(), condutor: z.guid("Escolha o motorista.") });

const km = inteiro(999999, "O hodômetro vai até 999.999 km.");
export const esquemaSaida = z.object({ veiculo: z.guid("Escolha o veículo."), condutor: z.guid("Escolha quem leva o veículo."), odometro: km });
export const esquemaEntrada = z.object({ id: z.guid(), odometro: km, pernoite: z.enum(["sim", "nao"]).default("nao") });

/** Hora local de Fortaleza de um instante do banco. */
export const horaLocal = (instante: string) =>
  new Date(instante).toLocaleTimeString("pt-BR", { timeZone: "America/Fortaleza", hour: "2-digit", minute: "2-digit" });
export const diaLocal = (instante: string) => new Date(instante).toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
export const diaHoraLocal = (instante: string) =>
  `${diaLocal(instante).split("-").reverse().join("/")} ${horaLocal(instante)}`;

/** O pedido vira autorização especial se cair numa destas regras (o banco confere de novo). */
export function especiaisDe(p: { data: string; saida: string; volta: string; fora: boolean }): (keyof typeof ESPECIAIS)[] {
  const dia = new Date(`${p.data}T12:00:00Z`).getUTCDay();
  return [...(p.fora ? (["fora_municipio"] as const) : []), ...(dia === 0 || dia === 6 ? (["fim_de_semana"] as const) : []), ...(p.saida < "07:00" || p.volta > "17:30" ? (["fora_expediente"] as const) : [])];
}
