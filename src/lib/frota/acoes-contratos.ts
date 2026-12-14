"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { primeiroErro } from "./comum";
import { esquemaCessao, esquemaLeitura, esquemaLocacao } from "./contratos";

export type Estado = { erro?: string; ok?: string } | undefined;

const TABELAS = {
  locacoes: { esquema: esquemaLocacao, rota: "/locados", vinculo: "locado" },
  cessoes: { esquema: esquemaCessao, rota: "/cedidos", vinculo: "cedido" },
} as const;

async function salvar(tabela: keyof typeof TABELAS, formData: FormData): Promise<Estado> {
  const pessoa = await exigirPapel("gestor_geral");
  const { esquema, rota, vinculo } = TABELAS[tabela];
  const dados = esquema.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const supabase = (await clienteSessao())!;
  const id = String(formData.get("id") ?? "");
  // O veículo não muda depois: a coluna não tem UPDATE no banco.
  const { veiculo_id, ...campos } = dados.data;
  const resultado = id
    ? await supabase.from(tabela).update(campos).eq("id", id).select("id")
    : await supabase.from(tabela).insert({ entidade_id: pessoa.entidadeId, veiculo_id, ...campos }).select("id");
  if (resultado.error?.code === "23505") return { erro: "Este veículo já tem um registro com este número." };
  if (resultado.error?.code === "23514") return { erro: `O veículo precisa estar cadastrado como ${vinculo}.` };
  if (resultado.error || !resultado.data.length) return { erro: "Não foi possível salvar. Tente de novo." };
  revalidatePath(rota);
  redirect(`${rota}/${resultado.data[0]!.id}`);
}

export async function salvarLocacao(_: Estado, formData: FormData) {
  return salvar("locacoes", formData);
}

export async function salvarCessao(_: Estado, formData: FormData) {
  return salvar("cessoes", formData);
}

export async function lancarLeitura(_: Estado, formData: FormData): Promise<Estado> {
  const pessoa = await exigirPapel("gestor_geral");
  const dados = esquemaLeitura.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  if (dados.data.data > hoje()) return { erro: "A leitura não pode ser de um dia que ainda não chegou." };
  const { error } = await (await clienteSessao())!.from("leituras").insert({ entidade_id: pessoa.entidadeId, ...dados.data });
  if (error?.code === "23514") return { erro: "O hodômetro não pode ser menor que o de um dia anterior, nem maior que o de um dia posterior." };
  if (error) return { erro: "Não foi possível salvar. Tente de novo." };
  revalidatePath("/locados", "layout");
  return { ok: "Leitura registrada." };
}
