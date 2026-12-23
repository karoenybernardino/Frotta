"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
// O banco valida o conteúdo e devolve a mensagem.
import { chamar, type Estado } from "@/lib/uso/rpc";
import { novaChave } from "./chave";

const SEM_PERMISSAO = "Seu perfil não pode fazer isto.";
const campo = (f: FormData, nome: string) => String(f.get(nome) ?? "");

// Quem confere o papel e o conteúdo é o banco; as travas dele voltam como texto para a tela.
async function executar(nome: string, args: Record<string, unknown>, ok: string): Promise<Estado> {
  const r = await chamar(nome, args, SEM_PERMISSAO);
  if (r.erro) return r.erro;
  revalidatePath("/", "layout");
  return { ok };
}

export async function registrarPedidoLai(_: Estado, f: FormData) {
  await exigirPapel("gestor_geral", "controle_interno");
  return executar("registrar_pedido_lai", {
    p_solicitante: campo(f, "solicitante"), p_canal: campo(f, "canal"), p_contato: campo(f, "contato"),
    p_assunto: campo(f, "assunto"), p_descricao: campo(f, "descricao"), p_recebido: campo(f, "recebido") || null,
  }, "Pedido registrado. O prazo de 20 dias já está contando.");
}

export async function prorrogarPedidoLai(_: Estado, f: FormData) {
  await exigirPapel("gestor_geral", "controle_interno");
  return executar("prorrogar_pedido_lai", { p_id: campo(f, "id"), p_justificativa: campo(f, "justificativa") }, "Prazo prorrogado em 10 dias. Avise o cidadão.");
}

export async function responderPedidoLai(_: Estado, f: FormData) {
  await exigirPapel("gestor_geral", "controle_interno");
  return executar("responder_pedido_lai", {
    p_id: campo(f, "id"), p_decisao: campo(f, "decisao"), p_resposta: campo(f, "resposta"), p_fundamento: campo(f, "fundamento"),
  }, "Resposta registrada.");
}

export async function registrarPedidoTitular(_: Estado, f: FormData) {
  await exigirPapel("administrador", "controle_interno");
  return executar("registrar_pedido_titular", { p_titular: campo(f, "titular"), p_tipo: campo(f, "tipo"), p_recebido: campo(f, "recebido") || null }, "Pedido registrado. O prazo é de 15 dias.");
}

export async function responderPedidoTitular(_: Estado, f: FormData) {
  await exigirPapel("administrador", "controle_interno");
  return executar("responder_pedido_titular", { p_id: campo(f, "id"), p_situacao: campo(f, "situacao"), p_resposta: campo(f, "resposta") }, "Resposta registrada na trilha de auditoria.");
}

export async function criarChaveApi(_: Estado, f: FormData) {
  await exigirPapel("administrador");
  const { chave, prefixo, hash } = novaChave();
  return executar("criar_chave_api", { p_nome: campo(f, "nome"), p_prefixo: prefixo, p_hash: hash }, `Copie agora, ela não aparece de novo: ${chave}`);
}

export async function revogarChaveApi(_: Estado, f: FormData) {
  await exigirPapel("administrador");
  return executar("revogar_chave_api", { p_id: campo(f, "id") }, "Chave revogada.");
}

export async function registrarRecursoLai(_: Estado, f: FormData) {
  await exigirPapel("gestor_geral", "controle_interno");
  return executar("registrar_recurso_lai", {
    p_pedido: campo(f, "id"), p_ciencia: campo(f, "ciencia") || null, p_recebido: campo(f, "recebido") || null,
    p_texto: campo(f, "texto"), p_autoridade: campo(f, "autoridade"),
  }, "Recurso registrado. O prazo para decidir é de 5 dias.");
}

export async function decidirRecursoLai(_: Estado, f: FormData) {
  await exigirPapel("gestor_geral", "controle_interno");
  return executar("decidir_recurso_lai", { p_id: campo(f, "id"), p_decisao: campo(f, "decisao"), p_resposta: campo(f, "resposta") }, "Decisão registrada. Avise o cidadão.");
}

export async function pedirRevisaoScore(_: Estado, f: FormData) {
  await exigirPapel("motorista");
  return executar("pedir_revisao_score", { p_motivo: campo(f, "motivo") }, "Pedido enviado. Uma pessoa vai analisar e responder aqui.");
}

export async function responderRevisaoScore(_: Estado, f: FormData) {
  await exigirPapel("gestor_geral", "controle_interno");
  return executar("responder_revisao_score", { p_id: campo(f, "id"), p_resposta: campo(f, "resposta") }, "Resposta enviada ao motorista.");
}

export async function salvarDadosPublicos(_: Estado, f: FormData) {
  await exigirPapel("administrador");
  return executar("salvar_dados_publicos", {
    p_site: campo(f, "site"), p_autoridade: campo(f, "autoridade"), p_ato_numero: campo(f, "ato_numero"), p_ato_data: campo(f, "ato_data") || null,
  }, "Dados salvos.");
}
