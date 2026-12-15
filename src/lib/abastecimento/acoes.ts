"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { z } from "zod";
import { primeiroErro, texto } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { calcularAlertas, precoDoContrato } from "./alertas";
import { esquemaAbastecimento, fecharNumeros, referenciaDe } from "./abastecimento";
import { anterioresDoVeiculo, contratosComPreco, limitesDaEntidade } from "./dados";

export type Estado = { erro?: string; ok?: string } | undefined;

// P0001 são as travas do banco, escritas para a tela; o resto não sai.
const traduzir = (e: { code: string; message: string }) => ({
  erro:
    e.code === "P0001"
      ? e.message
      : e.code === "42501"
        ? "Você não pode lançar abastecimento aqui. Confira o módulo de combustível e o seu perfil."
        : "Não foi possível salvar. Tente de novo.",
});

export async function lancarAbastecimento(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaAbastecimento.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const d = dados.data;
  const numeros = fecharNumeros(d);
  if ("erro" in numeros) return numeros;

  const supabase = (await clienteSessao())!;
  const [anteriores, contratos, limites] = await Promise.all([
    anterioresDoVeiculo(supabase, d.veiculo_id, d.data),
    contratosComPreco(supabase),
    limitesDaEntidade(supabase),
  ]);
  const alertas = calcularAlertas(
    { data: d.data, hora: d.hora, odometro: d.odometro, quantidade: numeros.quantidade, preco_unitario: numeros.preco_unitario },
    anteriores,
    precoDoContrato(contratos, d.fornecedor_id, d.data, d.combustivel),
    limites,
  );

  const { error } = await supabase.rpc("lancar_abastecimento", {
    p_veiculo: d.veiculo_id,
    p_data: d.data,
    p_hora: d.hora as string, // null segue como NULL; omitir o parâmetro não acha a função
    p_odometro: d.odometro,
    p_combustivel: d.combustivel,
    p_unidade: d.unidade_medida,
    p_quantidade: Number(numeros.quantidade),
    p_preco: Number(numeros.preco_unitario),
    p_total: Number(numeros.valor_total),
    p_pagamento: d.tipo_pagamento,
    p_fornecedor: d.fornecedor_id,
    p_cpf: d.cpf_responsavel,
    p_nome: d.nome_responsavel,
    p_empenho: d.empenho as string,
    p_alertas: alertas,
  });
  if (error) return traduzir(error);
  revalidatePath("/abastecimentos");
  redirect(`/abastecimentos?mes=${referenciaDe(d.data)}`);
}

export async function cancelarAbastecimento(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = z
    .object({ id: z.guid(), motivo: texto(10, 300, "Explique o motivo (pelo menos 10 letras).") })
    .safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("cancelar_abastecimento", { p_id: dados.data.id, p_motivo: dados.data.motivo });
  if (error) return traduzir(error);
  revalidatePath("/abastecimentos");
  redirect(`/abastecimentos/${dados.data.id}`);
}
