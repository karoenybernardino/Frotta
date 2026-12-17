"use server";

import { revalidatePath } from "next/cache";
import { exigirSessao } from "@/lib/acesso/sessao";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { achar, licoesDe, trilhasDe } from "./trilhas";

// A trilha tem de ser de um perfil da pessoa; o banco guarda só o código da lição.
async function minhaTrilha(id: string) {
  const pessoa = await exigirSessao();
  const t = achar(id);
  return t && trilhasDe(pessoa.papeis).some((x) => x.id === t.id) ? t : null;
}

export async function concluirLicao(_: Estado, formData: FormData): Promise<Estado> {
  const t = await minhaTrilha(String(formData.get("trilha") ?? ""));
  const licao = String(formData.get("licao") ?? "");
  if (!t || !licoesDe(t).some((l) => l.id === licao)) return { erro: "Lição não encontrada." };
  const { erro } = await chamar("concluir_licao", { p_trilha: t.id, p_licao: licao }, "Entre de novo para continuar.");
  if (erro) return erro;
  revalidatePath("/treinamento", "layout");
  return { ok: "Lição concluída." };
}

export async function pedirCertificado(_: Estado, formData: FormData): Promise<Estado> {
  const t = await minhaTrilha(String(formData.get("trilha") ?? ""));
  if (!t) return { erro: "Trilha não encontrada." };
  const { erro } = await chamar("emitir_certificado", { p_trilha: t.id, p_licoes: licoesDe(t).map((l) => l.id) }, "Entre de novo para continuar.");
  if (erro) return erro;
  revalidatePath("/treinamento", "layout");
  return { ok: "Certificado emitido." };
}
