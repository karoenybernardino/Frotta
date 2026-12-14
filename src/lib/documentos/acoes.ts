"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { emitir } from "./emitir";
import { FICHAS, type DonoFicha } from "./fichas";

export type Estado = { erro?: string; ok?: string } | undefined;

const pronto = (r: { erro: string } | { protocolo: string }): Estado =>
  "erro" in r ? r : { ok: `PDF gerado. Protocolo ${r.protocolo}.` };

// Prova do timbrado: usa o mesmo caminho dos outros documentos.
export async function emitirTesteTimbrado(): Promise<Estado> {
  const pessoa = await exigirPapel("administrador");
  const id = pessoa.entidadeId!;
  const { data } = await (await clienteSessao())!.from("entidade_timbrado").select("id").eq("entidade_id", id).maybeSingle();
  if (!data) return { erro: "Salve os dados da entidade antes de gerar o PDF." };
  const resultado = await emitir(id, {
    tipo: "teste_timbrado",
    donoTipo: "entidade",
    donoId: id,
    titulo: "Teste do papel timbrado",
    paragrafos: [
      "Este documento serve para conferir o cabeçalho, o rodapé e o brasão da entidade.",
      "Todo documento emitido pelo FROTTA sai neste papel, com protocolo, código de conferência e versão.",
    ],
  });
  revalidatePath("/administracao/entidade");
  return pronto(resultado);
}

// Ficha de um cadastro da frota. O texto é montado no servidor, com o que o RLS deixa ver.
export async function gerarFicha(_: Estado, formData: FormData): Promise<Estado> {
  const pessoa = await exigirPapel("gestor_geral");
  const dados = z
    .object({ dono: z.enum(Object.keys(FICHAS) as [DonoFicha, ...DonoFicha[]]), id: z.guid() })
    .safeParse(Object.fromEntries(formData));
  if (!dados.success) return { erro: "Não foi possível gerar o PDF." };
  const { dono, id } = dados.data;
  const ficha = await FICHAS[dono]((await clienteSessao())!, id);
  if (!ficha) return { erro: "Cadastro não encontrado." };
  const resultado = await emitir(pessoa.entidadeId!, { tipo: `ficha_${dono}`, donoTipo: dono, donoId: id, ...ficha });
  revalidatePath("/", "layout");
  return pronto(resultado);
}
