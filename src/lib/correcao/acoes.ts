"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { conferirTotal994, diferencas, esquemaDesistir, esquemaProtocolo, esquemaResposta, esquemaTabela, ESQUEMAS } from "./correcao";

export type Estado = { erro?: string; ok?: string } | undefined;

// P0001 são as travas do banco, escritas para a tela; o resto não sai.
const traduzir = (e: { code: string; message: string }): Estado => ({
  erro:
    e.code === "P0001"
      ? e.message
      : e.code === "42501"
        ? "Você não pode mexer neste requerimento. Só o gestor geral registra correções."
        : "Não foi possível salvar. Tente de novo.",
});

export async function registrarCorrecao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const tabela = esquemaTabela.safeParse(formData.get("tabela"));
  if (!tabela.success) return { erro: "Escolha o lançamento a corrigir." };
  const dados = ESQUEMAS[tabela.data].safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const d = dados.data as Record<string, string | number>;
  const id = String(d.id);
  if (tabela.data === "994") {
    const erro = conferirTotal994(d as unknown as { quantidade: string; preco_unitario: string; valor_total: string });
    if (erro) return { erro };
  }

  const supabase = (await clienteSessao())!;
  // O "antes" vem do banco, nunca do formulário.
  const { data: original, error: leitura } =
    tabela.data === "994"
      ? await supabase
          .from("abastecimentos")
          .select("data, odometro, quantidade::text, preco_unitario::text, valor_total::text, cpf_responsavel, nome_responsavel")
          .eq("id", id)
          .maybeSingle()
      : await supabase.from("os_veiculos").select("odometro, valor_total::text, descricao").eq("id", id).maybeSingle();
  if (leitura || !original) return { erro: "Lançamento não encontrado." };
  const mudou = diferencas(tabela.data, original as Record<string, unknown>, d);
  if (Object.keys(mudou).length === 0) return { erro: "Nada mudou em relação ao que foi enviado." };

  const { data: novo, error } = await supabase.rpc("registrar_correcao", { p_tabela: tabela.data, p_original: id, p_depois: mudou, p_motivo: String(d.motivo) });
  if (error) return traduzir(error);
  revalidatePath("/fechamento/correcao");
  redirect(`/fechamento/correcao/${novo}`);
}

export async function protocolarCorrecao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaProtocolo.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("protocolar_correcao", { p_id: dados.data.id, p_protocolo: dados.data.protocolo, p_data: dados.data.data });
  if (error) return traduzir(error);
  revalidatePath(`/fechamento/correcao/${dados.data.id}`);
  return { ok: "Protocolo registrado." };
}

export async function responderCorrecao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaResposta.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("decidir_correcao", { p_id: dados.data.id, p_aceita: dados.data.aceita === "sim", p_obs: dados.data.obs });
  if (error) return traduzir(error);
  revalidatePath(`/fechamento/correcao/${dados.data.id}`);
  return { ok: "Resposta do TCE registrada." };
}

export async function desistirCorrecao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaDesistir.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("desistir_correcao", { p_id: dados.data.id, p_motivo: dados.data.motivo });
  if (error) return traduzir(error);
  revalidatePath(`/fechamento/correcao/${dados.data.id}`);
  return { ok: "Requerimento retirado." };
}
