"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import {
  esquemaAditivo,
  esquemaContrato,
  esquemaFornecedor,
  esquemaOrgao,
  esquemaUnidadeOrc,
  esquemaVinculoUnidade,
  lerPrecos,
  lerRegras,
} from "./apoio";
import { primeiroErro } from "./comum";
import { buscarEstrutura } from "./tce";

export type Estado = { erro?: string; ok?: string } | undefined;

const FALHOU = { erro: "Não foi possível salvar. Tente de novo." };

// Toda ação confere o perfil no servidor; o RLS confere de novo no banco.
async function como(...papeis: string[]) {
  const pessoa = await exigirPapel(...papeis);
  return { pessoa, supabase: (await clienteSessao())! };
}

export async function importarDoTce(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await como("administrador");
  const ano = esquemaOrgao.shape.exercicio.safeParse(formData.get("exercicio"));
  if (!ano.success) return primeiroErro(ano.error);
  const { data: e } = await supabase.from("entidades").select("municipio_codigo, tipo").eq("id", pessoa.entidadeId!).single();
  if (!e) return FALHOU;
  let estrutura;
  try {
    estrutura = await buscarEstrutura(e.municipio_codigo, ano.data, e.tipo as "P" | "C");
  } catch {
    return { erro: "O TCE-CE não respondeu. Tente mais tarde ou cadastre à mão." };
  }
  if (!estrutura.length) return { erro: `O TCE-CE não tem órgãos deste município em ${ano.data}.` };
  const { data, error } = await supabase.rpc("importar_estrutura", { p_exercicio: ano.data, p_orgaos: estrutura });
  if (error) return FALHOU;
  revalidatePath("/administracao/orgaos");
  return { ok: data ? `${data} unidades novas vieram do TCE-CE.` : "A lista já está igual à do TCE-CE." };
}

export async function criarOrgao(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await como("administrador");
  const dados = esquemaOrgao.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await supabase.from("orgaos").insert({ entidade_id: pessoa.entidadeId, ...dados.data });
  if (error) return error.code === "23505" ? { erro: "Já existe um órgão com este código neste ano." } : FALHOU;
  revalidatePath("/administracao/orgaos");
  return { ok: "Órgão salvo." };
}

export async function criarUnidadeOrc(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await como("administrador");
  const dados = esquemaUnidadeOrc.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await supabase.from("unidades_orcamentarias").insert({ entidade_id: pessoa.entidadeId, ...dados.data });
  if (error) return error.code === "23505" ? { erro: "Já existe uma unidade com este código neste órgão." } : FALHOU;
  revalidatePath("/administracao/orgaos");
  return { ok: "Unidade salva." };
}

export async function vincularSecretaria(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await como("administrador");
  const dados = esquemaVinculoUnidade.safeParse(Object.fromEntries(formData));
  if (!dados.success) return FALHOU;
  const { id, unidade_id } = dados.data;
  const { data, error } = await supabase.from("unidades_orcamentarias").update({ unidade_id }).eq("id", id).select("id");
  if (error || !data.length) return FALHOU;
  revalidatePath("/administracao/orgaos");
  return { ok: "Salvo." };
}

const DOC_REPETIDO = { erro: "Já existe um fornecedor com este documento." };

export async function salvarFornecedor(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await como("gestor_geral");
  const id = String(formData.get("id") ?? "");
  const dados = esquemaFornecedor.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  if (id) {
    const ativo = formData.get("ativo") !== "nao";
    const { data, error } = await supabase.from("fornecedores").update({ ...dados.data, ativo }).eq("id", id).select("id");
    if (error?.code === "23505") return DOC_REPETIDO;
    if (error || !data.length) return FALHOU;
    revalidatePath(`/fornecedores/${id}`);
    return { ok: "Fornecedor atualizado. A mudança fica na trilha de auditoria." };
  }
  const { data, error } = await supabase
    .from("fornecedores")
    .insert({ entidade_id: pessoa.entidadeId, ...dados.data })
    .select("id")
    .single();
  if (error) return error.code === "23505" ? DOC_REPETIDO : FALHOU;
  redirect(`/fornecedores/${data.id}`);
}

export async function salvarContrato(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await como("gestor_geral");
  const campos = Object.fromEntries(formData);
  const dados = esquemaContrato.safeParse(campos);
  if (!dados.success) return primeiroErro(dados.error);
  const precos = lerPrecos(campos);
  if ("erro" in precos) return precos;
  const { error } = await supabase.from("contratos").insert({ entidade_id: pessoa.entidadeId, ...dados.data, ...precos });
  if (error) return error.code === "23505" ? { erro: "Este fornecedor já tem um contrato com este número." } : FALHOU;
  revalidatePath(`/fornecedores/${dados.data.fornecedor_id}`);
  return { ok: "Contrato salvo." };
}

export async function registrarAditivo(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await como("gestor_geral");
  const dados = esquemaAditivo.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { contrato_id, numero, fim, justificativa } = dados.data;
  const { error } = await supabase.rpc("registrar_aditivo", {
    p_contrato: contrato_id,
    p_numero: numero,
    p_fim: fim,
    p_justificativa: justificativa,
  });
  if (error?.code === "23514") return { erro: "A nova data precisa ser depois da atual." };
  if (error?.code === "23505") return { erro: "Este contrato já tem um aditivo com este número." };
  if (error) return FALHOU;
  revalidatePath("/fornecedores", "layout");
  return { ok: "Aditivo registrado." };
}

export async function salvarRegras(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await como("administrador", "gestor_geral");
  const regras = lerRegras(Object.fromEntries(formData));
  if ("erro" in regras) return regras;
  const { error } = await supabase
    .from("regras_alerta")
    .upsert({ entidade_id: pessoa.entidadeId, ...regras }, { onConflict: "entidade_id" });
  if (error) return FALHOU;
  revalidatePath("/administracao/regras");
  return { ok: "Regras salvas. Cada mudança fica na trilha de auditoria." };
}
