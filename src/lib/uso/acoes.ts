"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "./rpc";
import { esquemaAprovar, esquemaAutorizacao, esquemaCancelar, esquemaEntrada, esquemaPedido, esquemaRecusa, esquemaReserva, esquemaSaida, esquemaTroca } from "./uso";
import { esquemaId } from "@/lib/condutores/condutores";

export type { Estado };

const QUEM_DECIDE = "Só o gestor geral ou o responsável pelo transporte da secretaria decide pedidos.";
const outro = (p: Record<string, unknown>) => p;

export async function enviarPedido(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral");
  const d = esquemaPedido.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const p = d.data;
  const { data, erro } = await chamar(
    "enviar_solicitacao",
    {
      p_unidade: p.unidade, p_finalidade: p.finalidade, p_data: p.data, p_saida: p.saida, p_data_volta: p.data_volta, p_volta: p.volta, p_origem: p.origem,
      p_percurso: p.percurso, p_km: p.km, p_justificativa: p.justificativa, p_fora: p.fora === "sim", p_passageiros: p.passageiros, p_nomes: p.nomes, p_paciente: p.paciente === "sim",
      p_tipo: p.tipo, p_responsavel: p.responsavel, p_carga: p.carga, p_motorista: p.motorista === "sim", p_acessibilidade: p.acessibilidade === "sim",
    },
    "Seu perfil não pode pedir veículo para esta secretaria.",
  );
  if (erro) return erro;
  revalidatePath("/uso/solicitacoes");
  redirect(`/uso/solicitacoes/${data}`);
}

async function decidir(nome: string, args: Record<string, unknown>, id: string, ok: string, caminho = `/uso/solicitacoes/${id}`): Promise<Estado> {
  const { erro } = await chamar(nome, args, QUEM_DECIDE);
  if (erro) return erro;
  revalidatePath(caminho);
  revalidatePath("/uso/solicitacoes");
  return { ok };
}

export async function autorizarPedido(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("responsavel_transporte", "gestor_geral");
  const d = esquemaAutorizacao.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return decidir("decidir_autorizacao", outro({ p_id: d.data.id, p_autorizar: d.data.decisao === "sim", p_obs: d.data.obs }), d.data.id, d.data.decisao === "sim" ? "Autorização registrada." : "Pedido recusado.");
}

export async function recusarPedido(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("responsavel_transporte", "gestor_geral");
  const d = esquemaRecusa.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return decidir("recusar_solicitacao", { p_id: d.data.id, p_motivo: d.data.motivo }, d.data.id, "Pedido recusado.");
}

export async function aprovarPedido(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("responsavel_transporte", "gestor_geral");
  const d = esquemaAprovar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  return decidir("aprovar_solicitacao", { p_id: d.data.id, p_veiculo: d.data.veiculo, p_condutor: d.data.condutor }, d.data.id, "Pedido aprovado. O veículo e o motorista estão reservados.");
}

export async function cancelarPedido(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral");
  const d = esquemaCancelar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_solicitacao", { p_id: d.data.id, p_motivo: d.data.motivo }, "Só quem pediu ou quem decide na secretaria cancela o pedido.");
  if (erro) return erro;
  revalidatePath(`/uso/solicitacoes/${d.data.id}`);
  return { ok: "Pedido cancelado." };
}

export async function reservarVeiculo(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral");
  const d = esquemaReserva.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const r = d.data;
  const { erro } = await chamar(
    "reservar_veiculo",
    { p_veiculo: r.veiculo, p_condutor: r.condutor, p_data: r.data, p_inicio: r.inicio, p_fim: r.fim, p_passageiros: r.passageiros, p_destino: r.destino, p_motivo: r.motivo },
    "Seu perfil não pode reservar veículo.",
  );
  if (erro) return erro;
  revalidatePath("/uso/reservas");
  revalidatePath("/uso/escala");
  return { ok: "Reserva feita." };
}

export async function trocarMotorista(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("responsavel_transporte", "gestor_geral");
  const d = esquemaTroca.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("trocar_motorista", { p_id: d.data.id, p_condutor: d.data.condutor }, QUEM_DECIDE);
  if (erro) return erro;
  revalidatePath("/uso/escala");
  return { ok: "Motorista trocado." };
}

export async function cancelarReserva(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral");
  const d = esquemaCancelar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_agendamento", { p_id: d.data.id, p_motivo: d.data.motivo }, "Só quem fez a reserva ou quem decide na secretaria a cancela.");
  if (erro) return erro;
  revalidatePath("/uso/reservas");
  revalidatePath("/uso/escala");
  return { ok: "Reserva cancelada." };
}

const NA_GARAGEM = "Só o guarda da garagem, o responsável ou o gestor registram saída e entrada.";

export async function registrarSaida(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("guarda", "responsavel_transporte", "gestor_geral");
  const d = esquemaSaida.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("registrar_saida", { p_veiculo: d.data.veiculo, p_condutor: d.data.condutor, p_odometro: d.data.odometro }, NA_GARAGEM);
  if (erro) return erro;
  revalidatePath("/uso/garagem");
  return { ok: "Saída registrada." };
}

export async function registrarEntrada(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("guarda", "responsavel_transporte", "gestor_geral");
  const d = esquemaEntrada.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("registrar_entrada", { p_id: d.data.id, p_odometro: d.data.odometro, p_pernoite: d.data.pernoite === "sim" }, NA_GARAGEM);
  if (erro) return erro;
  revalidatePath("/uso/garagem");
  return { ok: "Entrada registrada." };
}

export async function darVisto(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral");
  const d = esquemaId.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("dar_visto_viagem", { p_id: d.data.id }, "Só quem pediu, o responsável ou o gestor dá o visto.");
  if (erro) return erro;
  revalidatePath("/uso/mapa");
  return { ok: "Visto registrado." };
}
