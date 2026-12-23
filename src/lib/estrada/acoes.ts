"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { fecharNumeros } from "@/lib/abastecimento/abastecimento";
import { calcularAlertas, precoDoContrato } from "@/lib/abastecimento/alertas";
import { anterioresDoVeiculo, contratosComPreco, limitesDaEntidade } from "@/lib/abastecimento/dados";
import { opcional, primeiroErro, texto } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { esquemaEstrada } from "./estrada";

export async function registrarEstrada(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("motorista");
  const dados = esquemaEstrada.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const d = dados.data;
  const numeros = fecharNumeros(d);
  if ("erro" in numeros) return numeros;
  const { erro } = await chamar(
    "registrar_estrada",
    {
      p_veiculo: d.veiculo_id, p_data: d.data, p_hora: d.hora, p_odometro: d.odometro, p_combustivel: d.combustivel,
      p_quantidade: Number(numeros.quantidade), p_preco: Number(numeros.preco_unitario), p_total: Number(numeros.valor_total),
      p_pagamento: d.tipo_pagamento, p_posto: d.posto,
    },
    "Você não pode registrar abastecimento. Fale com o gestor.",
  );
  if (erro) return erro;
  revalidatePath("/m/abastecer");
  return { ok: "Enviado. Agora anexe a foto do comprovante abaixo." };
}

export async function lancarEstrada(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = z
    .object({ id: z.guid(), fornecedor: z.guid("Escolha o fornecedor."), empenho: opcional(20) })
    .safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const supabase = (await clienteSessao())!;
  const { data: e } = await supabase
    .from("abastecimentos_estrada")
    .select("veiculo_id, data, hora, odometro, combustivel, quantidade, preco_unitario")
    .eq("id", dados.data.id)
    .maybeSingle();
  if (!e) return { erro: "Registro não encontrado." };
  const [anteriores, contratos, limites] = await Promise.all([
    anterioresDoVeiculo(supabase, e.veiculo_id, e.data),
    contratosComPreco(supabase),
    limitesDaEntidade(supabase),
  ]);
  const alertas = calcularAlertas(
    { data: e.data, hora: e.hora.slice(0, 5), odometro: e.odometro, quantidade: String(e.quantidade), preco_unitario: String(e.preco_unitario) },
    anteriores,
    precoDoContrato(contratos, dados.data.fornecedor, e.data, e.combustivel),
    limites,
  );
  const { erro } = await chamar(
    "lancar_estrada",
    { p_id: dados.data.id, p_fornecedor: dados.data.fornecedor, p_empenho: dados.data.empenho, p_alertas: alertas },
    "Você não pode lançar abastecimento aqui. Confira o módulo de combustível.",
  );
  if (erro) return erro;
  revalidatePath("/abastecimentos", "layout");
  return { ok: "Lançado em Abastecimentos." };
}

export async function recusarEstrada(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = z.object({ id: z.guid(), motivo: texto(10, 300, "Explique o motivo (pelo menos 10 letras).") }).safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { erro } = await chamar("recusar_estrada", { p_id: dados.data.id, p_motivo: dados.data.motivo }, "Você não pode recusar este registro.");
  if (erro) return erro;
  revalidatePath("/abastecimentos/estrada");
  return { ok: "Recusado." };
}
