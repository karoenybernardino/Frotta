"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro, texto, data } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { esquemaLinha, esquemaOrdem } from "./ordem";

export type Estado = { erro?: string; ok?: string } | undefined;

// P0001 são as travas do banco, escritas para a tela; o resto não sai.
const traduzir = (e: { code: string; message: string }) => ({
  erro:
    e.code === "P0001"
      ? e.message
      : e.code === "42501"
        ? "Você não pode mexer em ordens de serviço aqui. Confira o módulo de manutenção e o seu perfil."
        : "Não foi possível salvar. Tente de novo.",
});

export async function abrirOrdem(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaOrdem.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const d = dados.data;
  const { data: id, error } = await (await clienteSessao())!.rpc("abrir_ordem_servico", {
    p_numero: d.numero,
    p_data: d.data_os,
    p_fornecedor: d.fornecedor_id,
    p_empenho_numero: d.numero_empenho,
    p_empenho_data: d.data_empenho,
    p_cpf: d.cpf_responsavel,
    p_nome: d.nome_responsavel,
    p_veiculo: d.veiculo_id,
    p_odometro: d.odometro,
    p_valor: Number(d.valor_total),
    p_descricao: d.descricao,
  });
  if (error) return traduzir(error);
  revalidatePath("/ordens-servico");
  redirect(`/ordens-servico/${id}`);
}

export async function adicionarVeiculo(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaLinha.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const d = dados.data;
  const { error } = await (await clienteSessao())!.rpc("adicionar_veiculo_os", {
    p_os: d.os_id, p_veiculo: d.veiculo_id, p_odometro: d.odometro, p_valor: Number(d.valor_total), p_descricao: d.descricao,
  });
  if (error) return traduzir(error);
  revalidatePath(`/ordens-servico/${d.os_id}`);
  return { ok: "Veículo acrescentado à ordem." };
}

const motivo = texto(10, 300, "Explique o motivo (pelo menos 10 letras).");

export async function retirarVeiculo(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = z.object({ os_id: z.guid(), linha: z.guid(), motivo }).safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("retirar_veiculo_da_os", { p_linha: dados.data.linha, p_motivo: dados.data.motivo });
  if (error) return traduzir(error);
  revalidatePath(`/ordens-servico/${dados.data.os_id}`);
  return { ok: "Veículo tirado da ordem." };
}

export async function concluirOrdem(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = z.object({ id: z.guid(), data: data("Informe a data da conclusão.") }).safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("concluir_ordem_servico", { p_os: dados.data.id, p_data: dados.data.data });
  if (error) return traduzir(error);
  revalidatePath("/ordens-servico");
  redirect(`/ordens-servico/${dados.data.id}`);
}

export async function cancelarOrdem(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = z.object({ id: z.guid(), motivo }).safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("cancelar_ordem_servico", { p_os: dados.data.id, p_motivo: dados.data.motivo });
  if (error) return traduzir(error);
  revalidatePath("/ordens-servico");
  redirect(`/ordens-servico/${dados.data.id}`);
}
