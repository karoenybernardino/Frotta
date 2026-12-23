"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel, exigirSessao } from "@/lib/acesso/sessao";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { clienteSessao } from "@/lib/supabase/servidor";
import { VERSAO, empresa, versaoPolitica, versaoTermos } from "./politica";

export async function registrarCiencia(tipo: "politica" | "localizacao"): Promise<void> {
  await exigirSessao();
  const r = await chamar("registrar_ciencia", { p_tipo: tipo === "localizacao" ? "localizacao" : "politica", p_versao: VERSAO }, "Sem permissão.");
  if (r.erro) throw new Error("Não foi possível registrar.");
  revalidatePath("/", "layout");
}

/** Primeiro acesso: Termos de uso e Política de privacidade. A versão é decidida no servidor. */
export async function aceitarDocumentos(f: FormData): Promise<void> {
  await exigirSessao();
  if (f.get("li") !== "sim") return;
  const dono = await (await clienteSessao())!.from("encarregados").select("id").maybeSingle();
  if (dono.error) throw new Error("Não foi possível registrar.");
  for (const [p_tipo, p_versao] of [["termos", versaoTermos(empresa())], ["politica", versaoPolitica(empresa(), !!dono.data)]]) {
    const r = await chamar("registrar_ciencia", { p_tipo, p_versao }, "Sem permissão.");
    if (r.erro) throw new Error("Não foi possível registrar.");
  }
  revalidatePath("/", "layout");
}

export async function salvarEncarregado(_: Estado, f: FormData): Promise<Estado> {
  await exigirPapel("administrador");
  const r = await chamar(
    "salvar_encarregado",
    { p_nome: String(f.get("nome") ?? ""), p_email: String(f.get("email") ?? ""), p_telefone: String(f.get("telefone") ?? "") },
    "Só o administrador da entidade altera o encarregado.",
  );
  if (r.erro) return r.erro;
  revalidatePath("/", "layout");
  return { ok: "Encarregado salvo." };
}
