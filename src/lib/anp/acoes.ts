"use server";

import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/acesso/sessao";
import type { Estado } from "@/lib/equipe/acoes";
import { chamar } from "@/lib/uso/rpc";
import { lerCsvAnp } from "./anp";

export async function carregarAnp(_: Estado, f: FormData): Promise<Estado> {
  await exigirEquipe();
  const arquivo = f.get("arquivo");
  if (!(arquivo instanceof File) || !arquivo.size || arquivo.size > 200_000) return { erro: "Escolha um arquivo CSV de até 200 KB." };
  const lido = lerCsvAnp(await arquivo.text());
  if ("erro" in lido) return lido;
  const r = await chamar("importar_precos_anp", { p_linhas: lido.linhas }, "Só o administrador e a implantação carregam a ANP.");
  if (r.erro) return r.erro;
  revalidatePath("/equipe/anp");
  return { ok: `${lido.linhas.length} preços carregados.` };
}
