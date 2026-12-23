"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { primeiroErro } from "@/lib/frota/comum";
import { traduzir, type Estado } from "@/lib/uso/rpc";
import { conferirSenha } from "./senha";
import { exigirPapel } from "./sessao";

const esquema = z.object({ id: z.guid(), senha: z.string().min(1, "Digite a sua senha.").max(200, "Digite a sua senha.") });

async function excluir(formData: FormData, funcao: string, lista: string): Promise<Estado> {
  const pessoa = await exigirPapel("gestor_geral");
  const d = esquema.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const conferida = await conferirSenha(pessoa, d.data.senha);
  if ("erro" in conferida) return conferida;
  const { error } = await conferida.servico.rpc(funcao, { p_usuario: pessoa.id, p_id: d.data.id });
  if (error) return traduzir(error, "Você não pode excluir este registro.");
  revalidatePath("/", "layout");
  redirect(lista);
}

export async function excluirCondutor(_: Estado, f: FormData) {
  return excluir(f, "excluir_condutor", "/condutores");
}
export async function excluirProcesso(_: Estado, f: FormData) {
  return excluir(f, "excluir_processo_baixa", "/leilao");
}
