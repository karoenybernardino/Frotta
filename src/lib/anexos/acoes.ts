"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { conferirConteudo, erroDeTamanho, esquemaEnvio, esquemaRemocao, regraDe } from "./regras";

export type Estado = { erro?: string; ok?: string } | undefined;

// O dono de cada arquivo é conferido pelo banco (app.pode_anexar).
const QUEM_ENVIA = ["administrador", "gestor_geral"];
const TAMBEM_ENVIA: Record<string, string[]> = { abastecimento_estrada: ["motorista"], nota_posto: ["fiscal_contrato"] };
const quemEnvia = (dono: string) => [...QUEM_ENVIA, ...(Object.hasOwn(TAMBEM_ENVIA, dono) ? TAMBEM_ENVIA[dono]! : [])];
const donoDe = (pedido: unknown) => esquemaEnvio.safeParse(pedido).data?.dono ?? "";
const FALHOU = { erro: "Não foi possível enviar o arquivo. Tente de novo." };

// Passo 1: endereço assinado para o navegador mandar direto ao Storage (o RLS decide).
export async function prepararEnvio(pedido: unknown, tamanho: number) {
  const pessoa = await exigirPapel(...quemEnvia(donoDe(pedido)));
  const dados = esquemaEnvio.safeParse(pedido);
  const regra = dados.success ? regraDe(dados.data.dono, dados.data.categoria) : undefined;
  if (!regra) return FALHOU;
  const erro = erroDeTamanho(regra, Number(tamanho));
  if (erro) return { erro };
  const supabase = (await clienteSessao())!;
  const caminho = `${pessoa.entidadeId}/${randomUUID()}`;
  const { data, error } = await supabase.storage.from("anexos").createSignedUploadUrl(caminho);
  return error ? FALHOU : { url: data.signedUrl, caminho };
}

// Passo 2: o servidor lê o que chegou. Só vira anexo se o conteúdo passar.
export async function concluirEnvio(pedido: unknown, caminho: string): Promise<Estado> {
  const pessoa = await exigirPapel(...quemEnvia(donoDe(pedido)));
  const dados = esquemaEnvio.safeParse(pedido);
  const regra = dados.success ? regraDe(dados.data.dono, dados.data.categoria) : undefined;
  const [pasta, arquivo, ...resto] = String(caminho).split("/");
  if (!dados.success || !regra || pasta !== pessoa.entidadeId || !arquivo || resto.length) return FALHOU;

  const supabase = (await clienteSessao())!;
  const balde = supabase.storage.from("anexos");
  const { data, error } = await balde.download(caminho);
  if (error) return FALHOU;
  const bytes = new Uint8Array(await data.arrayBuffer());
  const conferido = conferirConteudo(regra, bytes);
  if ("erro" in conferido) {
    await balde.remove([caminho]);
    return conferido;
  }
  const { dono, donoId, categoria, nome } = dados.data;
  const { error: erroRegistro } = await supabase.from("anexos").insert({
    entidade_id: pessoa.entidadeId,
    dono_tipo: dono,
    dono_id: donoId,
    categoria,
    nome_arquivo: nome,
    tipo: conferido.tipo,
    tamanho: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    caminho,
  });
  if (erroRegistro) {
    await balde.remove([caminho]);
    return FALHOU;
  }
  revalidatePath("/", "layout");
  return { ok: "Arquivo enviado." };
}

export async function removerAnexo(_: Estado, formData: FormData): Promise<Estado> {
  // Quem pode remover cada anexo é o banco que decide.
  await exigirPapel(...QUEM_ENVIA, ...Object.values(TAMBEM_ENVIA).flat());
  const dados = esquemaRemocao.safeParse(Object.fromEntries(formData));
  if (!dados.success) return { erro: dados.error.issues[0]!.message };
  const { id, motivo } = dados.data;
  const { data, error } = await (await clienteSessao())!
    .from("anexos")
    .update({ motivo_remocao: motivo })
    .eq("id", id)
    .select("id");
  if (error || !data.length) return { erro: "Não foi possível remover. Tente de novo." };
  revalidatePath("/", "layout");
  return { ok: "Anexo removido." };
}
