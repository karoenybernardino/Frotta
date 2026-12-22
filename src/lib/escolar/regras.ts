// Transporte escolar (T70 a T72): rótulos, esquemas e a conta por aluno e por km. Sem banco.
import { z } from "zod";
import { data, inteiro, texto } from "@/lib/frota/comum";

export const TURNOS = { manha: "Manhã", tarde: "Tarde", noite: "Noite" } as const;
export const FONTES = { proprio: "Próprio", fundeb: "FUNDEB", pnate: "PNATE" } as const;
export const SERIES = ["Infantil", "1º ano", "2º ano", "3º ano", "4º ano", "5º ano", "6º ano", "7º ano", "8º ano", "9º ano", "Ensino médio"] as const;
// Quem abre as telas; o banco confere de novo, com módulo e unidade.
export const PAPEIS_ESCOLAR = ["gestor_geral", "controle_interno", "responsavel_transporte"];
export const PAPEIS_ALUNOS = ["gestor_geral", "responsavel_transporte"];

export const esquemaRota = z.object({
  id: z.union([z.literal(""), z.guid()]).default(""),
  unidade_id: z.guid("Escolha a secretaria."),
  nome: texto(3, 40, "Dê um nome à rota."),
  escola: texto(3, 80, "Informe a escola."),
  turno: z.enum(Object.keys(TURNOS) as [keyof typeof TURNOS], "Escolha o turno."),
  veiculo_id: z.guid("Escolha o veículo."),
  condutor_id: z.guid("Escolha o condutor."),
  km_dia: inteiro(999, "Informe os km, só números.").pipe(z.number().min(1, "Informe os km, só números.")),
  fonte: z.enum(Object.keys(FONTES) as [keyof typeof FONTES], "Escolha a fonte do recurso."),
  paradas: z.string().max(2000).transform((v) => v.split("\n").map((p) => p.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(60, "Cada parada tem até 60 letras.")).min(2, "Informe pelo menos duas paradas, uma por linha.").max(40, "Até 40 paradas.")),
});

export const esquemaAluno = z.object({
  rota_id: z.guid("Escolha a rota."),
  nome: texto(3, 60, "Escreva nome e sobrenome.").refine((n) => n.trim().split(/\s+/).length >= 2, "Escreva nome e sobrenome."),
  serie: z.enum(SERIES, "Escolha a série."),
  parada: texto(2, 60, "Escolha a parada."),
});

export const esquemaTfd = z.object({
  unidade_id: z.guid("Escolha a secretaria."),
  veiculo_id: z.guid("Escolha o veículo."),
  data: data("Informe a data."),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe a hora."),
  destino: texto(3, 80, "Informe o destino."),
  unidade_saude: texto(3, 80, "Informe a unidade de saúde."),
  // Só o código interno da Secretaria: CPF e cartão SUS não cabem.
  codigos: z.string().max(2000).transform((v) => [...new Set(v.split("\n").map((c) => c.trim().toUpperCase()).filter(Boolean))])
    .pipe(z.array(z.string().regex(/^[A-Z0-9-]{1,10}$/, "Use o código da Secretaria: até 10 letras ou números, sem nome, CPF ou cartão SUS.")).min(1, "Informe o código de pelo menos um paciente.").max(99, "Até 99 pacientes.")),
  acompanhantes: inteiro(99, "Acompanhantes: só números.").pipe(z.number()),
});

export type CustoRota = { rota_id: string; rota: string; escola: string; fonte: keyof typeof FONTES; alunos: number; km: number; custo: number };

const dividir = (valor: number, por: number) => (por > 0 ? valor / por : null);

/** Totais do T72. Sem aluno ou sem km fica "sem dado" (null), nunca zero. */
export function resumoEscolar(linhas: CustoRota[]) {
  const custo = linhas.reduce((s, l) => s + Math.round(l.custo * 100), 0) / 100;
  const alunos = linhas.reduce((s, l) => s + l.alunos, 0);
  const comAluno = linhas.filter((l) => l.alunos > 0).sort((a, b) => b.custo / b.alunos - a.custo / a.alunos);
  return { custo, alunos, porAluno: dividir(custo, alunos), maisCara: comAluno[0]?.rota ?? null };
}

export const porAluno = (l: CustoRota) => dividir(l.custo, l.alunos);
export const porKm = (l: CustoRota) => dividir(l.custo, l.km);

/** Fim do ano letivo: sem data (ou já passada) é pendência; a 15 dias ou menos, aviso ao gestor. */
export function avisoAnoLetivo(fim: string | null | undefined, hoje: string): string | null {
  const dias = fim ? (Date.parse(fim) - Date.parse(hoje)) / 86_400_000 : -1;
  if (dias < 0) return "Defina o fim do ano letivo. Sem a data, os nomes dos alunos não são apagados.";
  return dias <= 15 ? `O ano letivo acaba em ${fim!.split("-").reverse().join("/")}. Depois disso os nomes dos alunos são apagados.` : null;
}
