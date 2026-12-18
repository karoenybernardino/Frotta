"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
import { esquemaCoordenadas, esquemaEndereco } from "@/lib/geo/geo";
import { geocodificar } from "@/lib/geo/nominatim";
import { clienteSessao } from "@/lib/supabase/servidor";
import { primeiroErro } from "./comum";

type Estado = { erro?: string; ok?: string } | undefined;

async function gravar(id: string, latitude: number, longitude: number): Promise<Estado> {
  // O RLS deixa só o gestor geral alterar, e só na própria entidade.
  const { data, error } = await (await clienteSessao())!
    .from("fornecedores")
    .update({ latitude, longitude })
    .eq("id", id)
    .eq("tipo", "posto")
    .select("id");
  if (error || !data?.length) return { erro: "Não foi possível salvar a localização. Só o gestor geral altera, e só posto." };
  revalidatePath(`/fornecedores/${id}`);
  return { ok: "Localização do posto salva." };
}

export async function buscarLocalizacao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaEndereco.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const achado = await geocodificar(d.data.endereco);
  if ("erro" in achado) return { erro: achado.erro };
  return gravar(d.data.id, achado.latitude, achado.longitude);
}

export async function salvarLocalizacao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaCoordenadas.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return gravar(d.data.id, d.data.latitude, d.data.longitude);
}
