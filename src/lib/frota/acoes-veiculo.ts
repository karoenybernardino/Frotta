"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { primeiroErro } from "./comum";
import { esquemaVeiculo } from "./veiculo";

export type Estado = { erro?: string; ok?: string } | undefined;

export async function salvarVeiculo(_: Estado, formData: FormData): Promise<Estado> {
  const pessoa = await exigirPapel("gestor_geral");
  const id = String(formData.get("id") ?? "");
  const dados = esquemaVeiculo.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const supabase = (await clienteSessao())!;
  const resultado = id
    ? await supabase.from("veiculos").update(dados.data).eq("id", id).select("id")
    : await supabase.from("veiculos").insert({ entidade_id: pessoa.entidadeId, ...dados.data }).select("id");
  // A mensagem não diz quem cadastrou: pode ser outra entidade do município.
  if (resultado.error?.code === "23505") return { erro: "Este RENAVAM já está cadastrado." };
  if (resultado.error || !resultado.data.length) return { erro: "Não foi possível salvar. Tente de novo." };
  revalidatePath("/veiculos");
  redirect(`/veiculos/${resultado.data[0]!.id}`);
}
