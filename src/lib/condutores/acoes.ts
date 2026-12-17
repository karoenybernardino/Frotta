"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel, exigirSessao } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { esquemaCondutor, esquemaId, esquemaMotivo, esquemaTransferencia } from "./condutores";

export type { Estado };

const SO_GESTOR = "Só o gestor geral cadastra condutores e termos.";
const dadosDe = (f: FormData) => ({ ...Object.fromEntries(f), cursos: f.getAll("cursos"), itens: f.getAll("itens") });

export async function salvarCondutor(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaCondutor.safeParse(dadosDe(formData));
  if (!d.success) return primeiroErro(d.error);
  const c = d.data;
  const { data, erro } = await chamar(
    "salvar_condutor",
    {
      p_id: c.id || null, p_unidade: c.unidade, p_nome: c.nome, p_matricula: c.matricula, p_vinculo: c.vinculo, p_cpf: c.cpf, p_rg: c.rg,
      p_cnh: c.cnh, p_categoria: c.categoria, p_primeira: c.primeira, p_validade: c.validade, p_cursos: c.cursos, p_usuario: c.usuario || null, p_ativo: c.ativo === "sim",
    },
    SO_GESTOR,
  );
  if (erro) return erro;
  revalidatePath("/condutores");
  redirect(`/condutores/${data}`);
}

export async function registrarTermoCondutor(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaId.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("registrar_termo_condutor", { p_id: d.data.id }, SO_GESTOR);
  if (erro) return erro;
  revalidatePath(`/condutores/${d.data.id}`);
  return { ok: "Termo de responsabilidade registrado." };
}

export async function registrarTransferencia(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaTransferencia.safeParse(dadosDe(formData));
  if (!d.success) return primeiroErro(d.error);
  const t = d.data;
  const { data, erro } = await chamar(
    "registrar_transferencia",
    {
      p_veiculo: t.veiculo, p_de: t.de, p_para: t.para, p_data: t.data, p_tipo: t.tipo, p_volta: t.volta || null, p_ato: t.ato, p_recebedor: t.recebedor,
      p_odometro: Number(t.odometro), p_combustivel: t.combustivel, p_itens: t.itens, p_avarias: t.avarias, p_motivo: t.motivo,
    },
    SO_GESTOR,
  );
  if (erro) return erro;
  revalidatePath("/transferencias");
  redirect(`/transferencias/${data}`);
}

export async function confirmarTransferencia(_: Estado, formData: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaId.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("confirmar_transferencia", { p_id: d.data.id }, "Só quem recebe o veículo confirma o termo.");
  if (erro) return erro;
  revalidatePath(`/transferencias/${d.data.id}`);
  return { ok: "Recebimento confirmado. O termo está concluído." };
}

export async function cancelarTransferencia(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const d = esquemaMotivo.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_transferencia", { p_id: d.data.id, p_motivo: d.data.motivo }, SO_GESTOR);
  if (erro) return erro;
  revalidatePath(`/transferencias/${d.data.id}`);
  return { ok: "Termo cancelado." };
}
