"use server";

import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import type { Ponto, Veiculo } from "./ao-vivo";

const PAPEIS = ["gestor_geral", "controle_interno", "responsavel_transporte"] as const;

/** Atualização do mapa a cada 15 s. O banco confere de novo quem vê cada veículo. */
export async function carregarFrota(): Promise<Veiculo[] | null> {
  await exigirPapel(...PAPEIS);
  const { data, error } = await (await clienteSessao())!.rpc("frota_ao_vivo");
  return error ? null : ((data ?? []) as Veiculo[]);
}

export async function carregarRastro(veiculo: string): Promise<Ponto[] | null> {
  await exigirPapel(...PAPEIS);
  if (!z.guid().safeParse(veiculo).success) return null;
  const { data, error } = await (await clienteSessao())!.rpc("rastro_do_dia", { p_veiculo: veiculo });
  return error ? null : ((data ?? []) as Ponto[]);
}
