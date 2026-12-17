"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { esquemaAjuste, esquemaEntrada, esquemaSaida, esquemaTanque, esquemaTransferencia } from "./tanques";

export type { Estado };

// Só o gestor geral mexe no tanque; o banco confere de novo.
const SEM = "Só o gestor geral mexe no estoque do tanque.";

export async function salvarTanque(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaTanque.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("salvar_tanque", { p_nome: d.data.nome, p_local: d.data.local, p_combustivel: d.data.combustivel, p_capacidade: d.data.capacidade, p_minimo: d.data.minimo || "0" }, SEM);
  if (erro) return erro;
  revalidatePath("/tanques");
  return { ok: "Tanque salvo." };
}

export async function registrarEntrada(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaEntrada.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const p = d.data;
  const { erro } = await chamar("registrar_entrada_tanque", { p_tanque: p.tanque, p_data: p.data, p_litros: p.litros, p_preco: p.preco, p_nota: p.nota, p_empenho: p.empenho, p_fornecedor: p.fornecedor }, SEM);
  if (erro) return erro;
  revalidatePath("/tanques");
  redirect("/tanques");
}

export async function registrarSaida(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaSaida.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("registrar_saida_tanque", { p_tanque: d.data.tanque, p_veiculo: d.data.veiculo, p_litros: d.data.litros, p_odometro: d.data.odometro }, SEM);
  if (erro) return erro;
  revalidatePath("/tanques");
  redirect("/tanques");
}

export async function transferirEntreTanques(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaTransferencia.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("transferir_tanque", { p_origem: d.data.origem, p_destino: d.data.destino, p_litros: d.data.litros }, SEM);
  if (erro) return erro;
  revalidatePath("/tanques");
  redirect("/tanques");
}

export async function ajustarTanque(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaAjuste.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("ajustar_tanque", { p_tanque: d.data.tanque, p_medicao: d.data.medicao, p_justificativa: d.data.justificativa }, SEM);
  if (erro) return erro;
  revalidatePath("/tanques");
  redirect("/tanques");
}
