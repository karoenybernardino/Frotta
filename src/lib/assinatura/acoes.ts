"use server";

import { revalidatePath } from "next/cache";
import { conferirSenha } from "@/lib/acesso/senha";
import { exigirPapel, exigirSessao } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, traduzir, type Estado } from "@/lib/uso/rpc";
import { esquemaAssinar, esquemaCancelarAssinatura, esquemaPedirAssinatura, esquemaRecusar } from "./assinatura";

export type { Estado };

const PERFIS = ["gestor_geral", "responsavel_transporte", "fiscal_contrato", "controle_interno", "administrador", "solicitante", "motorista", "guarda"];

export async function pedirAssinatura(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...PERFIS);
  const d = esquemaPedirAssinatura.safeParse({ ...Object.fromEntries(formData), assinantes: formData.getAll("assinantes") });
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "pedir_assinatura",
    { p_documento: d.data.documento, p_assinantes: d.data.assinantes, p_prazo: d.data.prazo || null, p_recado: d.data.recado || null },
    "Você não pode pedir assinatura deste documento.",
  );
  if (erro) return erro;
  revalidatePath("/assinaturas");
  return { ok: "Pedido de assinatura enviado." };
}

export async function recusarAssinatura(_: Estado, formData: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaRecusar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("recusar_assinatura", { p_id: d.data.id, p_motivo: d.data.motivo }, "Só quem foi chamado a assinar pode recusar.");
  if (erro) return erro;
  revalidatePath("/assinaturas");
  return { ok: "Assinatura recusada." };
}

export async function cancelarAssinatura(_: Estado, formData: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaCancelarAssinatura.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_assinatura", { p_id: d.data.id }, "Só quem pediu a assinatura pode cancelar.");
  if (erro) return erro;
  revalidatePath("/assinaturas");
  return { ok: "Pedido cancelado." };
}

// Assina com a senha do FROTTA: o servidor confere a senha e só então chama a função que o navegador não alcança.
export async function assinarSelecionados(_: Estado, formData: FormData): Promise<Estado> {
  const pessoa = await exigirSessao();
  const d = esquemaAssinar.safeParse({ ...Object.fromEntries(formData), ids: formData.getAll("ids") });
  if (!d.success) return primeiroErro(d.error);

  const conferida = await conferirSenha(pessoa, d.data.senha);
  if ("erro" in conferida) return conferida;
  const { servico, ip, aparelho } = conferida;

  let feitas = 0;
  for (const id of d.data.ids) {
    const { error: falha } = await servico.rpc("assinar_documento", {
      p_id: id, p_usuario: pessoa.id, p_cargo: d.data.cargo, p_ip: ip, p_aparelho: aparelho,
    });
    if (falha) {
      revalidatePath("/assinaturas");
      const t = traduzir(falha, "Você não pode assinar este documento.")?.erro ?? "Não foi possível assinar.";
      return { erro: feitas ? `${feitas} assinado${feitas === 1 ? "" : "s"}. O próximo parou: ${t}` : t };
    }
    feitas += 1;
  }
  revalidatePath("/assinaturas");
  return { ok: feitas === 1 ? "Documento assinado." : `${feitas} documentos assinados.` };
}
