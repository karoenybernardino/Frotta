"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { primeiroErro } from "./comum";
import { esquemaBaixa, esquemaDestinacao, lerVirada } from "./destinacao";

export type Estado = { erro?: string; ok?: string } | undefined;

// P0001 são as travas do banco, escritas para a tela; o resto não sai.
const traduzir = (e: { code: string; message: string }) => ({
  erro: e.code === "P0001" ? e.message : e.code === "23505" ? "Já existe uma destinação igual a esta." : "Não foi possível salvar. Tente de novo.",
});

export async function destinar(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaDestinacao.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const d = dados.data;
  const { error } = await (await clienteSessao())!.rpc("destinar", {
    p_veiculo: d.veiculo_id,
    p_uo: d.uo_id,
    p_data: d.data,
    p_odometro: d.odometro,
    p_finalidade: d.finalidade,
    p_rateio: d.rateio,
  });
  if (error) return traduzir(error);
  revalidatePath("/destinacao");
  return { ok: "Destinação salva." };
}

export async function darBaixa(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaBaixa.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const d = dados.data;
  const { error } = await (await clienteSessao())!.rpc("dar_baixa", {
    p_destinacao: d.destinacao_id,
    p_data: d.data,
    p_motivo: d.motivo,
    p_odometro: d.odometro,
    p_nova_uo: d.nova_uo,
    p_nova_finalidade: d.nova_finalidade,
  });
  if (error) return traduzir(error);
  revalidatePath("/destinacao");
  redirect(`/destinacao/${d.destinacao_id}`);
}

export async function virarExercicio(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const itens = lerVirada(Object.fromEntries(formData));
  if ("erro" in itens) return itens;
  const { data, error } = await (await clienteSessao())!.rpc("virar_exercicio", {
    p_ano: Number(formData.get("ano")),
    p_itens: itens.itens,
  });
  if (error) return traduzir(error);
  revalidatePath("/destinacao", "layout");
  return { ok: `${data} destinações geradas. Vão na remessa de janeiro.` };
}
