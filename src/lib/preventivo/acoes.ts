"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { esquemaEncerrar, esquemaHorimetro, esquemaIdSimples, esquemaPlano, esquemaPneu, esquemaRevisao, esquemaRodizio, esquemaSubstituicao, esquemaSulco } from "./preventivo";

export type { Estado };

// Cada ação confere o papel aqui; o banco confere de novo, inclusive a secretaria do veículo.
const QUEM = ["gestor_geral", "responsavel_transporte"] as const;
const SEM = "Você não pode mexer neste veículo.";

async function executar(rota: string, nome: string, args: Record<string, unknown>, ok: string): Promise<Estado> {
  const { erro } = await chamar(nome, args, SEM);
  if (erro) return erro;
  revalidatePath(rota);
  return { ok };
}

export async function salvarPlano(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaPlano.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const p = d.data;
  return executar("/planos", "salvar_plano", { p_veiculo: p.veiculo, p_item: p.item, p_medido: p.medido_em, p_intervalo: p.intervalo, p_data: p.data || null, p_leitura: p.leitura === "" ? null : p.leitura }, "Plano salvo.");
}

export async function registrarRevisao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaRevisao.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return executar("/planos", "registrar_revisao", { p_plano: d.data.plano, p_data: d.data.data, p_leitura: d.data.leitura === "" ? null : d.data.leitura }, "Revisão registrada.");
}

export async function atualizarHorimetro(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaHorimetro.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return executar("/planos", "atualizar_horimetro", { p_plano: d.data.plano, p_leitura: d.data.leitura }, "Horímetro atualizado.");
}

export async function desligarPlano(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaIdSimples.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return executar("/planos", "desligar_plano", { p_plano: d.data.id }, "Plano desligado.");
}

export async function instalarPneu(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaPneu.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const p = d.data;
  return executar("/pneus", "instalar_pneu", { p_veiculo: p.veiculo, p_posicao: p.posicao, p_fogo: p.fogo, p_marca: p.marca, p_km: p.km, p_sulco: p.sulco }, "Pneu registrado.");
}

export async function medirSulco(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaSulco.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return executar("/pneus", "medir_sulco", { p_pneu: d.data.pneu, p_sulco: d.data.sulco }, "Sulco registrado.");
}

export async function fazerRodizio(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaRodizio.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return executar("/pneus", "fazer_rodizio", { p_a: d.data.a, p_b: d.data.b }, "Rodízio feito.");
}

export async function registrarSubstituicao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaSubstituicao.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const p = d.data;
  return executar("/substituicoes", "registrar_substituicao", { p_parado: p.parado, p_substituto: p.substituto, p_motivo: p.motivo, p_inicio: p.inicio, p_fim: p.fim || null }, "Substituição registrada.");
}

export async function encerrarSubstituicao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...QUEM);
  const d = esquemaEncerrar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return executar("/substituicoes", "encerrar_substituicao", { p_id: d.data.id, p_data: d.data.data }, "Substituição encerrada.");
}
