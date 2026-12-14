"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { esquemaEntidade } from "./regras";

export type Estado = { erro?: string; ok?: string } | undefined;

const FALHOU = { erro: "Não foi possível salvar. Tente de novo." };

export async function salvarEntidade(_: Estado, formData: FormData): Promise<Estado> {
  const pessoa = await exigirPapel("administrador");
  const dados = esquemaEntidade.safeParse(Object.fromEntries(formData));
  if (!dados.success) return { erro: dados.error.issues[0]!.message };
  const { nome, cnpj, modelo, linha2, rodape, ...responsavel } = dados.data;
  const supabase = (await clienteSessao())!;
  const entidade_id = pessoa.entidadeId;

  if (modelo === "imagem") {
    const { count } = await supabase
      .from("anexos")
      .select("id", { count: "exact", head: true })
      .eq("categoria", "cabecalho")
      .is("removido_em", null);
    if (!count) return { erro: "Envie a imagem do cabeçalho antes de usar o timbrado pronto." };
  }

  const identificacao = await supabase.rpc("alterar_identificacao", { p_nome: nome, p_cnpj: cnpj });
  if (identificacao.error) {
    return identificacao.error.code === "23505" ? { erro: "Este CNPJ já está em outro cadastro." } : FALHOU;
  }
  const [r, t] = await Promise.all([
    supabase.from("entidade_dados").upsert({ entidade_id, ...responsavel }, { onConflict: "entidade_id" }),
    supabase.from("entidade_timbrado").upsert({ entidade_id, modelo, linha2, rodape }, { onConflict: "entidade_id" }),
  ]);
  if (r.error || t.error) return FALHOU;
  revalidatePath("/", "layout");
  return { ok: "Dados salvos. A mudança fica na trilha de auditoria." };
}
