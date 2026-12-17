"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "@/lib/uso/rpc";
import {
  esquemaCancelar, esquemaConclusao, esquemaConfirmacao, esquemaCodigo, esquemaCota, esquemaEscolha, esquemaNota, esquemaOrcamento,
  esquemaPedidoServico, esquemaRegra, esquemaRequisicao, esquemaVinculo,
} from "./requisicoes";

export type { Estado };

// Cada ação confere o papel no servidor; o banco confere de novo (e vale o que ele disser).
const PODE_EMITIR = ["gestor_geral", "responsavel_transporte"] as const;

export async function emitirRequisicao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...PODE_EMITIR);
  const d = esquemaRequisicao.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { data, erro } = await chamar(
    "emitir_requisicao",
    { p_veiculo: d.data.veiculo, p_fornecedor: d.data.fornecedor, p_combustivel: d.data.combustivel, p_litros: d.data.litros },
    "Você não pode emitir requisição para este veículo.",
  );
  if (erro) return erro;
  revalidatePath("/requisicoes");
  redirect(`/requisicoes/${data}`);
}

export async function cancelarRequisicao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...PODE_EMITIR);
  const d = esquemaCancelar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_requisicao", { p_id: d.data.id, p_motivo: d.data.motivo }, "Só quem emitiu ou o gestor cancela.");
  if (erro) return erro;
  revalidatePath("/requisicoes");
  revalidatePath(`/requisicoes/${d.data.id}`);
  return { ok: "Cancelada." };
}

export async function definirRegra(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral", "administrador");
  const d = esquemaRegra.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("definir_regra_abastecimento", { p_exigir: d.data.exigir, p_horas: d.data.horas }, "Só o gestor geral muda a regra.");
  if (erro) return erro;
  revalidatePath("/requisicoes");
  return { ok: "Regra salva." };
}

export async function definirCota(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaCota.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "definir_cota",
    { p_veiculo: d.data.veiculo || null, p_unidade: d.data.unidade || null, p_litros: d.data.litros },
    "Só o gestor geral define cota.",
  );
  if (erro) return erro;
  revalidatePath("/cotas");
  return { ok: "Cota salva." };
}

export async function desativarCota(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const id = String(formData.get("id") ?? "");
  const { erro } = await chamar("desativar_cota", { p_id: id }, "Só o gestor geral muda cota.");
  if (erro) return erro;
  revalidatePath("/cotas");
  return { ok: "Cota desligada." };
}

export async function registrarNota(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("fiscal_contrato", "gestor_geral");
  const d = esquemaNota.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "registrar_nota_posto",
    { p_fornecedor: d.data.fornecedor, p_numero: d.data.numero, p_inicio: d.data.inicio, p_fim: d.data.fim, p_valor: d.data.valor, p_observacao: d.data.observacao },
    "Só o fiscal do contrato ou o gestor registra nota.",
  );
  if (erro) return erro;
  revalidatePath("/notas-posto");
  return { ok: "Nota conferida e registrada." };
}

export async function enviarPedidoServico(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...PODE_EMITIR);
  const d = esquemaPedidoServico.safeParse({ ...Object.fromEntries(formData), oficinas: formData.getAll("oficinas") });
  if (!d.success) return primeiroErro(d.error);
  const { data, erro } = await chamar(
    "enviar_pedido_servico",
    { p_veiculo: d.data.veiculo, p_descricao: d.data.descricao, p_urgencia: d.data.urgencia, p_oficinas: d.data.oficinas },
    "Você não pode pedir serviço para este veículo.",
  );
  if (erro) return erro;
  revalidatePath("/manutencao/pedidos");
  redirect(`/manutencao/pedidos/${data}`);
}

export async function escolherCotacao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...PODE_EMITIR);
  const d = esquemaEscolha.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("escolher_cotacao", { p_cotacao: d.data.cotacao, p_motivo: d.data.motivo }, "Você não pode escolher neste pedido.");
  if (erro) return erro;
  revalidatePath("/manutencao/pedidos", "layout");
  return { ok: "Oficina escolhida." };
}

export async function cancelarPedidoServico(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...PODE_EMITIR);
  const d = esquemaCancelar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_pedido_servico", { p_id: d.data.id, p_motivo: d.data.motivo }, "Só quem pediu ou o gestor cancela.");
  if (erro) return erro;
  revalidatePath("/manutencao/pedidos", "layout");
  return { ok: "Pedido cancelado." };
}

// ---- Portal do posto e da oficina ----

export async function consultarRequisicao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("posto");
  const d = esquemaCodigo.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("consultar_requisicao", { p_codigo: d.data.codigo }, "Só o posto consulta o código.");
  if (erro) return erro;
  // O código não é segredo: só vale para o posto dono, uma vez.
  redirect(`/posto?codigo=${encodeURIComponent(d.data.codigo)}`);
}

export async function confirmarRequisicao(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("posto");
  const d = esquemaConfirmacao.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "confirmar_requisicao",
    { p_codigo: d.data.codigo, p_odometro: d.data.odometro, p_quantidade: d.data.litros, p_preco: d.data.preco, p_cpf: d.data.cpf, p_nome: d.data.nome },
    "Só o posto confirma o abastecimento.",
  );
  if (erro) return erro;
  revalidatePath("/posto", "layout");
  redirect("/posto/historico");
}

export async function orcarServico(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("oficina");
  const d = esquemaOrcamento.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "orcar_servico",
    { p_cotacao: d.data.cotacao, p_valor: d.data.valor, p_prazo: d.data.prazo, p_observacao: d.data.observacao },
    "Só a oficina convidada orça.",
  );
  if (erro) return erro;
  revalidatePath("/oficina", "layout");
  return { ok: "Orçamento enviado." };
}

export async function concluirServico(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("oficina");
  const d = esquemaConclusao.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("concluir_servico_oficina", { p_cotacao: d.data.cotacao, p_data: d.data.data }, "Só a oficina escolhida conclui.");
  if (erro) return erro;
  revalidatePath("/oficina", "layout");
  return { ok: "Serviço concluído." };
}

export async function vincularFornecedor(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("administrador");
  const d = esquemaVinculo.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("vincular_fornecedor", { p_usuario: d.data.usuario, p_fornecedor: d.data.fornecedor }, "Só o administrador vincula.");
  if (erro) return erro;
  revalidatePath(`/administracao/usuarios/${d.data.usuario}`);
  return { ok: "Fornecedor vinculado." };
}

