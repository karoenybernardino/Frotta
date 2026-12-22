"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel, exigirSessao } from "@/lib/acesso/sessao";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { VERSAO } from "./politica";

export async function registrarCiencia(tipo: "politica" | "localizacao"): Promise<void> {
  await exigirSessao();
  const r = await chamar("registrar_ciencia", { p_tipo: tipo === "localizacao" ? "localizacao" : "politica", p_versao: VERSAO }, "Sem permissão.");
  if (r.erro) throw new Error("Não foi possível registrar.");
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
