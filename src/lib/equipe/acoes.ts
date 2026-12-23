"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { criarConta, gravarSenhaProvisoria } from "@/lib/acesso/contas";
import { MENSAGEM_INDISPONIVEL } from "@/lib/acesso/regras";
import { exigirEquipe, exigirPapel } from "@/lib/acesso/sessao";
import { esquemaId, esquemaSituacao, gerarSenha } from "@/lib/cadastro/regras";
import { clienteServico, clienteSessao } from "@/lib/supabase/servidor";
import { CONFIRMACOES_ESCOLAR,
  esquemaAdminCliente,
  esquemaCliente,
  esquemaDadosCliente,
  esquemaModulos,
  esquemaNovoAcesso,
  esquemaPapelEquipe,
  esquemaPessoaEquipe,
  esquemaSituacaoCliente,
  esquemaSuporte,
  type Acao,
} from "./regras";

export type Estado = { erro?: string; ok?: string } | undefined;

const FALHOU = { erro: "Não foi possível salvar. Tente de novo." };
const PROPRIO = { erro: "Você não pode mudar o próprio acesso." };
const JA_CLIENTE = { erro: "Já existe cliente com este CNPJ, ou deste tipo neste município." };

const invalido = (e: { issues: { message: string }[] }) => ({ erro: e.issues[0]!.message });
const campos = (f: FormData) => ({ ...Object.fromEntries(f), modulos: f.getAll("modulos") });
const acesso = (codigo: string, senha: string) =>
  `Código de acesso: ${codigo}\nSenha provisória: ${senha}\nAnote agora: a senha não aparece de novo.`;

// Toda ação da equipe começa aqui: confere o papel no servidor. O banco confere de novo.
async function comoEquipe(acao: Acao) {
  const pessoa = await exigirEquipe(acao);
  return { pessoa, supabase: (await clienteSessao())! };
}

// Cria a conta no Auth e o cadastro; se o cadastro falhar, a conta não fica solta.
async function comContaNova<T>(cadastrar: (id: string) => PromiseLike<{ data: T; error: { code: string } | null }>) {
  const servico = clienteServico();
  if (!servico) return { erro: MENSAGEM_INDISPONIVEL, codigoErro: "" } as const;
  const senha = gerarSenha();
  const id = await criarConta(servico, senha);
  if (!id) return { erro: FALHOU.erro, codigoErro: "" } as const;
  const { data, error } = await cadastrar(id);
  if (error) {
    await servico.auth.admin.deleteUser(id);
    return { erro: FALHOU.erro, codigoErro: error.code } as const;
  }
  return { data, senha } as const;
}

const ficha = (id: string) => revalidatePath(`/equipe/clientes/${id}`);

export async function criarCliente(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoEquipe("clientes");
  const dados = esquemaCliente.safeParse(campos(formData));
  if (!dados.success) return invalido(dados.error);
  const r = await comContaNova((id) => supabase.rpc("criar_cliente", { p_admin: id, p: dados.data }));
  if ("erro" in r) return r.codigoErro === "23505" ? JA_CLIENTE : { erro: r.erro };
  revalidatePath("/equipe/clientes");
  return { ok: `Cliente cadastrado.\n${acesso((r.data as { codigo: string }).codigo, r.senha)}` };
}

export async function salvarCliente(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoEquipe("clientes");
  const dados = esquemaDadosCliente.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  const { id, nome, cnpj, ...contrato } = dados.data;
  const { data, error } = await supabase.from("entidades").update({ nome, cnpj }).eq("id", id).select("id");
  if (error?.code === "23505") return JA_CLIENTE;
  if (error || !data.length) return FALHOU;
  const salvo = await supabase.from("entidade_contratos").update(contrato).eq("entidade_id", id).select("entidade_id");
  if (salvo.error) return FALHOU;
  // Cliente cadastrado antes desta tela ainda não tem contrato.
  if (!salvo.data.length && (await supabase.from("entidade_contratos").insert({ entidade_id: id, ...contrato })).error) return FALHOU;
  ficha(id);
  return { ok: "Salvo." };
}

export async function mudarSituacaoCliente(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoEquipe("clientes");
  const dados = esquemaSituacaoCliente.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  const { id, situacao, motivo } = dados.data;
  const { error } = await supabase.rpc("mudar_situacao_entidade", { p_entidade: id, p_situacao: situacao, p_motivo: motivo });
  if (error) return FALHOU;
  ficha(id);
  return { ok: "Situação atualizada." };
}

export async function salvarModulos(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoEquipe("modulos");
  const dados = esquemaModulos.safeParse(campos(formData));
  if (!dados.success) return invalido(dados.error);
  const { id, modulos, motivo } = dados.data;
  const { error } = await supabase.rpc("definir_modulos", { p_entidade: id, p_modulos: modulos, p_motivo: motivo });
  if (error) return error.code === "P0001" ? { erro: error.message } : FALHOU;
  ficha(id);
  return { ok: "Módulos salvos." };
}

export async function confirmarEscolar(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoEquipe("modulos");
  const id = z.guid().safeParse(formData.get("id"));
  if (!id.success) return FALHOU;
  const itens = Object.keys(CONFIRMACOES_ESCOLAR);
  if (itens.some((c) => formData.get(c) !== "sim")) return { erro: "Marque os quatro itens. Sem todos, o módulo não liga." };
  const { error } = await supabase.from("confirmacoes_escolar").insert({ entidade_id: id.data, ...Object.fromEntries(itens.map((c) => [c, true])) });
  if (error) return FALHOU;
  ficha(id.data);
  return { ok: "Confirmações registradas." };
}

export async function criarAdminCliente(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoEquipe("clientes");
  const dados = esquemaAdminCliente.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  const { id: entidade, nome } = dados.data;
  const r = await comContaNova((id) => supabase.rpc("criar_admin_cliente", { p_entidade: entidade, p_id: id, p_nome: nome }));
  if ("erro" in r) return { erro: r.erro };
  ficha(entidade);
  return { ok: `Administrador criado.\n${acesso(r.data as string, r.senha)}` };
}

// O banco confere a permissão, exige a troca e derruba as sessões antes de a senha mudar.
async function novaSenha(
  supabase: SupabaseClient,
  funcao: "redefinir_admin_cliente" | "redefinir_acesso_equipe",
  args: Record<string, unknown>,
  id: string,
  zerarFator: boolean,
): Promise<Estado> {
  const servico = clienteServico();
  if (!servico) return { erro: MENSAGEM_INDISPONIVEL };
  if ((await supabase.rpc(funcao, args)).error) return FALHOU;
  const senha = gerarSenha();
  if (!(await gravarSenhaProvisoria(servico, id, senha, zerarFator))) return FALHOU;
  return { ok: `Senha provisória: ${senha}\nAnote agora: ela não aparece de novo.` };
}

export async function redefinirAdminCliente(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoEquipe("clientes");
  const dados = esquemaNovoAcesso.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  const { id, motivo, zerarFator } = dados.data;
  return novaSenha(supabase, "redefinir_admin_cliente", { p_usuario: id, p_motivo: motivo, p_zerar_fator: zerarFator }, id, zerarFator);
}

export async function convidarPessoa(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await comoEquipe("equipe");
  const dados = esquemaPessoaEquipe.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  // O código enviado é ignorado: o banco sorteia.
  const r = await comContaNova((id) =>
    supabase.from("equipe").insert({ usuario_id: id, codigo_acesso: "FRT-0000", ...dados.data }).select("codigo_acesso").single(),
  );
  if ("erro" in r) return { erro: r.erro };
  revalidatePath("/equipe/pessoas");
  return { ok: `Pessoa incluída.\n${acesso(r.data!.codigo_acesso, r.senha)}` };
}

async function alterarPessoa(supabase: SupabaseClient, id: string, mudanca: { papel?: string; ve_clientes?: boolean; ativo?: boolean }) {
  const { data, error } = await supabase.from("equipe").update(mudanca).eq("usuario_id", id).select("usuario_id");
  if (error || !data.length) return false;
  revalidatePath("/equipe/pessoas");
  return true;
}

export async function salvarPapel(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await comoEquipe("equipe");
  const dados = esquemaPapelEquipe.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  if (dados.data.id === pessoa.id) return PROPRIO;
  const { id, ...mudanca } = dados.data;
  return (await alterarPessoa(supabase, id, mudanca)) ? { ok: "Salvo." } : FALHOU;
}

export async function mudarSituacaoPessoa(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await comoEquipe("equipe");
  const dados = esquemaSituacao.safeParse(Object.fromEntries(formData));
  if (!dados.success) return FALHOU;
  const { id, ativo } = dados.data;
  if (id === pessoa.id) return PROPRIO;
  if (!(await alterarPessoa(supabase, id, { ativo }))) return FALHOU;
  return { ok: ativo ? "Acesso desbloqueado." : "Bloqueado. O acesso caiu na hora." };
}

export async function redefinirPessoa(_: Estado, formData: FormData): Promise<Estado> {
  const { pessoa, supabase } = await comoEquipe("equipe");
  const dados = esquemaId.safeParse(Object.fromEntries(formData));
  if (!dados.success) return FALHOU;
  const { id } = dados.data;
  if (id === pessoa.id) return PROPRIO;
  return novaSenha(supabase, "redefinir_acesso_equipe", { p_usuario: id }, id, !!formData.get("zerarFator"));
}

// ---------------------------------------------------------------------------
// Autorização de suporte: quem dá e encerra é o administrador do cliente.
// ---------------------------------------------------------------------------
export async function autorizarSuporte(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("administrador");
  const dados = esquemaSuporte.safeParse(Object.fromEntries(formData));
  if (!dados.success) return invalido(dados.error);
  const supabase = (await clienteSessao())!;
  const { error } = await supabase.rpc("autorizar_suporte", { p_motivo: dados.data.motivo, p_horas: dados.data.horas });
  if (error) return FALHOU;
  revalidatePath("/administracao/suporte");
  return { ok: "Acesso autorizado. Ele acaba sozinho no fim do prazo." };
}

export async function encerrarSuporte(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("administrador");
  const dados = esquemaId.safeParse(Object.fromEntries(formData));
  if (!dados.success) return FALHOU;
  const { error } = await (await clienteSessao())!.rpc("encerrar_suporte", { p_id: dados.data.id });
  if (error) return FALHOU;
  revalidatePath("/administracao/suporte");
  return { ok: "Acesso encerrado." };
}
