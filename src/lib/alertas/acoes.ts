"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro, texto } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";

export type Estado = { erro?: string; ok?: string } | undefined;

export const esquemaTratar = z.object({
  chave: z.string().regex(/^[a-z0-9_:.-]{5,120}$/, "Alerta inválido."),
  justificativa: texto(15, 300, "Explique em pelo menos 15 letras o que foi feito."),
});

export async function tratarAlerta(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaTratar.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("tratar_alerta", { p_chave: dados.data.chave, p_justificativa: dados.data.justificativa });
  if (error)
    return {
      erro: error.code === "P0001" ? error.message : error.code === "42501" ? "Só o gestor geral trata alertas." : "Não foi possível salvar. Tente de novo.",
    };
  revalidatePath("/alertas");
  revalidatePath("/inicio");
  return { ok: "Alerta marcado como tratado." };
}
