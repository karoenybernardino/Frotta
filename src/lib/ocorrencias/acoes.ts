"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "@/lib/uso/rpc";
import * as e from "./ocorrencias";

export type { Estado };

// Só o gestor geral escreve; o banco confere de novo.
async function gravar<T>(esquema: z.ZodType<T>, formData: FormData, funcao: string, args: (d: T) => Record<string, unknown>, ok: string): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquema.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(funcao, args(d.data), "Sem permissão, ou o módulo está desligado para a entidade.");
  if (erro) return erro;
  revalidatePath("/", "layout");
  return { ok };
}

export async function registrarMulta(_: Estado, f: FormData) {
  return gravar(e.esquemaMulta, f, "registrar_multa", (d) => ({
    p_veiculo: d.veiculo, p_auto: d.auto, p_data: d.data, p_hora: d.hora, p_local: d.local, p_codigo: d.codigo,
    p_descricao: d.descricao, p_gravidade: d.gravidade, p_valor: d.valor, p_orgao: d.orgao, p_recebida: d.recebida,
  }), "Multa registrada. Confira o condutor e o prazo na lista.");
}
export async function indicarCondutor(_: Estado, f: FormData) {
  return gravar(e.esquemaIndicacao, f, "andar_multa", (d) => ({ p_id: d.id, p_acao: "indicar", p_condutor: d.condutor }), "Condutor indicado.");
}
export async function recorrerMulta(_: Estado, f: FormData) {
  return gravar(e.esquemaRecurso, f, "andar_multa", (d) => ({ p_id: d.id, p_acao: "recorrer", p_motivo: d.motivo }), "Recurso registrado.");
}
export async function pagarMulta(_: Estado, f: FormData) {
  return gravar(e.esquemaPagamento, f, "andar_multa", (d) => ({ p_id: d.id, p_acao: "pagar", p_data: d.data, p_comprovante: d.comprovante }), "Pagamento registrado.");
}
export async function registrarVencimento(_: Estado, f: FormData) {
  return gravar(e.esquemaVencimento, f, "registrar_vencimento", (d) => ({ p_veiculo: d.veiculo, p_tipo: d.tipo, p_vence: d.vence, p_comprovante: d.comprovante }), "Vencimento registrado.");
}
export async function registrarSinistro(_: Estado, f: FormData) {
  return gravar(e.esquemaSinistro, f, "registrar_sinistro", (d) => ({
    p_veiculo: d.veiculo, p_tipo: d.tipo, p_data: d.data, p_local: d.local, p_condutor: d.condutor || null,
    p_testemunhas: d.testemunhas, p_boletim: d.boletim, p_descricao: d.descricao, p_seguro: d.seguro === "sim",
  }), "Sinistro registrado. Peça os três orçamentos.");
}
export async function orcarSinistro(_: Estado, f: FormData) {
  return gravar(e.esquemaOrcamento, f, "orcar_sinistro", (d) => ({ p_sinistro: d.id, p_oficina: d.oficina, p_valor: d.valor, p_data: d.data }), "Orçamento registrado.");
}
export async function encerrarSinistro(_: Estado, f: FormData) {
  return gravar(e.esquemaEncerramento, f, "encerrar_sinistro", (d) => ({ p_sinistro: d.id }), "Reparo liberado.");
}
export async function lancarDespesa(_: Estado, f: FormData) {
  return gravar(e.esquemaDespesa, f, "lancar_despesa", (d) => ({ p_veiculo: d.veiculo, p_tipo: d.tipo, p_data: d.data, p_valor: d.valor, p_fornecedor: d.fornecedor, p_comprovante: d.comprovante }), "Despesa lançada.");
}
export async function cancelarDespesa(_: Estado, f: FormData) {
  return gravar(e.esquemaCancelamento, f, "cancelar_despesa", (d) => ({ p_id: d.id, p_motivo: d.motivo }), "Despesa cancelada.");
}
export async function salvarPeca(_: Estado, f: FormData) {
  return gravar(e.esquemaPeca, f, "salvar_peca", (d) => ({ p_nome: d.nome, p_codigo: d.codigo, p_categoria: d.categoria, p_unidade: d.unidade, p_minimo: d.minimo || "0", p_marca: d.marca, p_local: d.local }), "Peça cadastrada. O saldo começa em zero: dê entrada pela nota.");
}
export async function entrarPeca(_: Estado, f: FormData) {
  return gravar(e.esquemaEntradaPeca, f, "entrar_peca", (d) => ({ p_peca: d.peca, p_quantidade: d.quantidade, p_valor: d.valor, p_nota: d.nota, p_fornecedor: d.fornecedor, p_data: d.data }), "Entrada registrada.");
}
export async function sairPeca(_: Estado, f: FormData) {
  return gravar(e.esquemaSaidaPeca, f, "sair_peca", (d) => ({ p_peca: d.peca, p_quantidade: d.quantidade, p_os: d.os, p_retirado: d.retirado }), "Saída registrada.");
}
export async function abrirProcesso(_: Estado, f: FormData) {
  return gravar(e.esquemaProcesso, f, "abrir_processo_baixa", (d) => ({ p_veiculo: d.veiculo, p_motivo: d.motivo, p_laudo: d.laudo, p_data: d.data }), "Processo aberto. Anexe o laudo.");
}
export async function avaliarProcesso(_: Estado, f: FormData) {
  return gravar(e.esquemaAvaliacao, f, "avaliar_processo", (d) => ({ p_id: d.id, p_valor: d.valor, p_data: d.data }), "Avaliação registrada. Anexe o documento.");
}
export async function leiloarProcesso(_: Estado, f: FormData) {
  return gravar(e.esquemaLeilao, f, "leiloar_processo", (d) => ({ p_id: d.id, p_edital: d.edital, p_data: d.data, p_arrematante: d.arrematante, p_valor: d.valor }), "Leilão registrado.");
}
export async function editarProcesso(_: Estado, f: FormData) {
  return gravar(e.esquemaEdicaoProcesso, f, "editar_processo", (d) => ({ p_id: d.id, p_motivo: d.motivo, p_laudo: d.laudo, p_data: d.data }), "Processo alterado.");
}
