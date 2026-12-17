"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe, exigirSessao } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "@/lib/uso/rpc";
import {
  competenciaNumero, esquemaCancelarFatura, esquemaChamado, esquemaComunicado, esquemaDecidirAcesso, esquemaEncerrar, esquemaFatura,
  esquemaId, esquemaMensagem, esquemaPedirAcesso, esquemaRecebimento,
} from "./suporte";

export type { Estado };

const SEM = "Você não pode fazer isto.";
const linhas = (f: FormData) => Object.fromEntries(f);

// Cliente --------------------------------------------------------------------

export async function abrirChamado(_: Estado, f: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaChamado.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { data, erro } = await chamar(
    "abrir_chamado", { p_tema: d.data.tema, p_urgencia: d.data.urgencia, p_assunto: d.data.assunto, p_texto: d.data.texto }, SEM,
  );
  if (erro) return erro;
  revalidatePath("/suporte");
  redirect(`/suporte/${data}`);
}

// Serve cliente e equipe: o banco decide pelo papel de quem chama.
export async function enviarMensagem(_: Estado, f: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaMensagem.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("enviar_mensagem", { p_chamado: d.data.chamado, p_texto: d.data.texto }, SEM);
  if (erro) return erro;
  revalidatePath(`/suporte/${d.data.chamado}`);
  revalidatePath(`/equipe/suporte/${d.data.chamado}`);
  return { ok: "Enviado." };
}

export async function encerrarChamado(_: Estado, f: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaEncerrar.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("encerrar_chamado", { p_id: d.data.chamado, p_solucao: d.data.solucao }, "Só quem abriu o chamado, ou o suporte, encerra.");
  if (erro) return erro;
  revalidatePath(`/suporte/${d.data.chamado}`);
  revalidatePath(`/equipe/suporte/${d.data.chamado}`);
  return { ok: "Chamado encerrado." };
}

export async function decidirAcesso(_: Estado, f: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaDecidirAcesso.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("decidir_acesso_suporte", { p_id: d.data.id, p_autoriza: d.data.decisao === "autorizar" }, "Só o administrador da entidade decide.");
  if (erro) return erro;
  revalidatePath("/suporte", "layout");
  return { ok: d.data.decisao === "autorizar" ? "Acesso autorizado. Tudo fica registrado." : "Pedido recusado." };
}

export async function lerComunicado(_: Estado, f: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaId.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("marcar_comunicado_lido", { p_id: d.data.id }, SEM);
  if (erro) return erro;
  revalidatePath("/suporte");
  return { ok: "Marcado como lido." };
}

// Equipe ---------------------------------------------------------------------

export async function pedirAcesso(_: Estado, f: FormData): Promise<Estado> {
  await exigirEquipe("responder");
  const d = esquemaPedirAcesso.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("pedir_acesso_suporte", { p_chamado: d.data.chamado, p_motivo: d.data.motivo, p_horas: Number(d.data.horas) }, SEM);
  if (erro) return erro;
  revalidatePath(`/equipe/suporte/${d.data.chamado}`);
  return { ok: "Pedido enviado. Nada abre até o responsável do cliente autorizar." };
}

export async function cancelarPedidoAcesso(_: Estado, f: FormData): Promise<Estado> {
  await exigirEquipe("responder");
  const d = esquemaId.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_pedido_acesso", { p_id: d.data.id }, SEM);
  if (erro) return erro;
  revalidatePath("/equipe/suporte", "layout");
  return { ok: "Pedido cancelado." };
}

export async function enviarComunicado(_: Estado, f: FormData): Promise<Estado> {
  await exigirEquipe();
  const d = esquemaComunicado.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "enviar_comunicado", { p_titulo: d.data.titulo, p_tipo: d.data.tipo, p_mensagem: d.data.mensagem, p_entidade: d.data.para || null }, SEM,
  );
  if (erro) return erro;
  revalidatePath("/equipe/comunicados");
  return { ok: "Comunicado enviado." };
}

export async function emitirFatura(_: Estado, f: FormData): Promise<Estado> {
  await exigirEquipe("faturamento");
  const d = esquemaFatura.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "emitir_fatura",
    { p_entidade: d.data.entidade, p_competencia: competenciaNumero(d.data.competencia), p_nota: d.data.nota, p_valor: d.data.valor, p_vencimento: d.data.vencimento },
    SEM,
  );
  if (erro) return erro;
  revalidatePath("/equipe/faturamento");
  return { ok: "Fatura registrada." };
}

export async function registrarRecebimento(_: Estado, f: FormData): Promise<Estado> {
  await exigirEquipe("faturamento");
  const d = esquemaRecebimento.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("registrar_recebimento", { p_id: d.data.id, p_data: d.data.data }, SEM);
  if (erro) return erro;
  revalidatePath("/equipe/faturamento");
  return { ok: "Recebimento registrado." };
}

export async function cancelarFatura(_: Estado, f: FormData): Promise<Estado> {
  await exigirEquipe("faturamento");
  const d = esquemaCancelarFatura.safeParse(linhas(f));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_fatura", { p_id: d.data.id, p_motivo: d.data.motivo }, SEM);
  if (erro) return erro;
  revalidatePath("/equipe/faturamento");
  return { ok: "Fatura cancelada." };
}
