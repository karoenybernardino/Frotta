"use server";

import { revalidatePath } from "next/cache";
import { MENSAGEM_INDISPONIVEL } from "@/lib/acesso/regras";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteServico, clienteSessao } from "@/lib/supabase/servidor";
import { esquemaId, esquemaPerfil, esquemaSituacao, esquemaUnidade, esquemaUsuario, gerarSenha } from "./regras";

export type Estado = { erro?: string; ok?: string } | undefined;

const FALHOU = { erro: "Não foi possível salvar. Tente de novo." };
const PROPRIO = { erro: "Você não pode mudar o próprio acesso." };
const NOME_REPETIDO = { erro: "Já existe uma unidade com este nome." };

// Toda ação começa aqui: confere no servidor se quem pede é administrador.
async function comoAdministrador() {
  const pessoa = await exigirPapel("administrador");
  return { pessoa, supabase: (await clienteSessao())! };
}

const invalido = (e: { issues: { message: string }[] }) => ({ erro: e.issues[0]!.message });

export async function criarUsuario(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoAdministrador();
  const dados = esquemaUsuario.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  const servico = clienteServico();
  if (!servico) return { erro: MENSAGEM_INDISPONIVEL };

  const senha = gerarSenha();
  const { data, error } = await servico.auth.admin.createUser({
    email: `${crypto.randomUUID()}@login.frotta.invalid`,
    password: senha,
    email_confirm: true,
  });
  if (error) return FALHOU;
  const { data: codigo, error: erroCadastro } = await supabase.rpc("criar_usuario", {
    p_id: data.user.id,
    p_nome: dados.data.nome,
    p_cpf: dados.data.cpf,
    p_papel: dados.data.papel,
    p_unidade: dados.data.unidade,
  });
  if (erroCadastro) {
    // A conta ficou sem cadastro: sai, para não sobrar login solto.
    await servico.auth.admin.deleteUser(data.user.id);
    return FALHOU;
  }
  revalidatePath("/administracao/usuarios");
  return { ok: `Usuário criado.\nCódigo de acesso: ${codigo}\nSenha provisória: ${senha}\nAnote agora: a senha não aparece de novo.` };
}

export async function salvarUsuario(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await comoAdministrador();
  const dados = esquemaPerfil.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  const { id, nome, papel, unidade } = dados.data;
  if (id === pessoa.id) return PROPRIO;

  const { data, error } = await supabase.from("usuarios").update({ nome }).eq("id", id).select("id");
  if (error || !data.length) return FALHOU;
  const { error: erroPerfil } = await supabase.rpc("definir_vinculo", { p_usuario: id, p_papel: papel, p_unidade: unidade });
  if (erroPerfil) return FALHOU;
  revalidatePath("/administracao/usuarios");
  return { ok: "Salvo." };
}

export async function mudarSituacaoUsuario(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await comoAdministrador();
  const dados = esquemaSituacao.safeParse(Object.fromEntries(formData));
  if (!dados.success) return FALHOU;
  const { id, ativo } = dados.data;
  if (id === pessoa.id) return PROPRIO;
  const { data, error } = await supabase.from("usuarios").update({ ativo }).eq("id", id).select("id");
  if (error || !data.length) return FALHOU;
  revalidatePath("/administracao/usuarios");
  return { ok: ativo ? "Usuário reativado." : "Usuário desativado. O acesso caiu na hora." };
}

export async function novoAcesso(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoAdministrador();
  const dados = esquemaId.safeParse({ id: formData.get("id") });
  const servico = clienteServico();
  if (!dados.success) return FALHOU;
  if (!servico) return { erro: MENSAGEM_INDISPONIVEL };
  const { id } = dados.data;
  // O banco confere a permissão, exige a troca e derruba as sessões antes de mudar a senha.
  const { error } = await supabase.rpc("redefinir_acesso", { p_usuario: id });
  if (error) return FALHOU;
  if (formData.get("zerarFator")) {
    const { data, error: erroLista } = await servico.auth.admin.mfa.listFactors({ userId: id });
    if (erroLista) return FALHOU;
    for (const f of data.factors) {
      const { error: erroFator } = await servico.auth.admin.mfa.deleteFactor({ id: f.id, userId: id });
      if (erroFator) return FALHOU;
    }
  }
  const senha = gerarSenha();
  const { error: erroSenha } = await servico.auth.admin.updateUserById(id, { password: senha });
  if (erroSenha) return FALHOU;
  return { ok: `Senha provisória: ${senha}\nAnote agora: ela não aparece de novo.` };
}

export async function verCpf(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoAdministrador();
  const dados = esquemaId.safeParse({ id: formData.get("id") });
  if (!dados.success) return FALHOU;
  const { data, error } = await supabase.rpc("ver_cpf", { p_usuario: dados.data.id });
  if (error) return { erro: "Não foi possível consultar o CPF." };
  return { ok: data ? `CPF: ${data}` : "CPF não informado." };
}

export async function criarUnidade(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await comoAdministrador();
  const dados = esquemaUnidade.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  const { error } = await supabase.from("unidades").insert({ entidade_id: pessoa.entidadeId, nome: dados.data.nome });
  if (error) return error.code === "23505" ? NOME_REPETIDO : FALHOU;
  revalidatePath("/administracao/unidades");
  return { ok: "Unidade salva." };
}

export async function renomearUnidade(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoAdministrador();
  const id = esquemaId.safeParse({ id: formData.get("id") });
  const dados = esquemaUnidade.safeParse(Object.fromEntries(formData));
  if (!id.success) return FALHOU;
  if (!dados.success) return invalido(dados.error);
  const { data, error } = await supabase.from("unidades").update({ nome: dados.data.nome }).eq("id", id.data.id).select("id");
  if (error?.code === "23505") return NOME_REPETIDO;
  if (error || !data.length) return FALHOU;
  revalidatePath("/administracao/unidades");
  return { ok: "Salvo." };
}

export async function mudarSituacaoUnidade(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoAdministrador();
  const dados = esquemaSituacao.safeParse(Object.fromEntries(formData));
  if (!dados.success) return FALHOU;
  const { id, ativo } = dados.data;
  const { data, error } = await supabase.from("unidades").update({ ativa: ativo }).eq("id", id).select("id");
  if (error || !data.length) return FALHOU;
  revalidatePath("/administracao/unidades");
  return { ok: ativo ? "Unidade reativada." : "Unidade desativada." };
}
