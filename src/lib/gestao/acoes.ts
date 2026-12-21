"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro, texto } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { DESTINOS } from "./gestao";

export type Estado = { erro?: string; ok?: string } | undefined;

const esquemaDestino = z.object({
  veiculo: z.guid("Veículo inválido."),
  destino: z.enum(Object.keys(DESTINOS) as [keyof typeof DESTINOS, ...(keyof typeof DESTINOS)[]], "Escolha o destino."),
  justificativa: texto(15, 300, "Escreva de 15 a 300 letras."),
});

const esquemaPortal = z.object({ ligar: z.enum(["sim", "nao"]), motivo: texto(3, 120, "Escreva o motivo (de 3 a 120 letras).") });

const falha = (e: { code?: string; message: string }) => ({
  erro: e.code === "P0001" ? e.message : e.code === "42501" ? "Seu perfil não pode fazer isso." : "Não foi possível salvar. Tente de novo.",
});

export async function registrarDestino(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaDestino.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const d = dados.data;
  const { error } = await (await clienteSessao())!.rpc("registrar_destino", { p_veiculo: d.veiculo, p_destino: d.destino, p_justificativa: d.justificativa });
  if (error) return falha(error);
  revalidatePath("/ociosos");
  return { ok: "Decisão registrada na trilha de auditoria." };
}

export async function definirPortal(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("prefeito");
  const dados = esquemaPortal.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("definir_portal", { p_ligado: dados.data.ligar === "sim", p_motivo: dados.data.motivo });
  if (error) return falha(error);
  revalidatePath("/prefeito");
  return { ok: dados.data.ligar === "sim" ? "Portal ligado." : "Portal desligado." };
}
