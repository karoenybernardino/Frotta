"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clienteServico, clienteSessao } from "@/lib/supabase/servidor";
import { COOKIE_ATIVIDADE, ehCookieSupabase, opcoesCookie } from "./cookies";
import {
  MENSAGEM_ERRO_LOGIN,
  MENSAGEM_INDISPONIVEL,
  esquemaFator,
  esquemaLogin,
  esquemaNovaSenha,
  hashCodigo,
  ipDaRequisicao,
  proximaTela,
} from "./regras";
import { exigirPessoa, pessoaAtual } from "./sessao";

export type Estado = { erro?: string } | undefined;

// Toda falha leva o mesmo tempo mínimo: a demora não revela se o código existe.
const ESPERA_MINIMA_MS = 1500;

async function falhar(inicio: number): Promise<Estado> {
  const resta = ESPERA_MINIMA_MS - (Date.now() - inicio);
  if (resta > 0) await new Promise((r) => setTimeout(r, resta));
  return { erro: MENSAGEM_ERRO_LOGIN };
}

async function origem() {
  const h = await headers();
  return { p_ip: ipDaRequisicao(h), p_aparelho: h.get("user-agent")?.slice(0, 300) ?? null };
}

async function marcarAtividade() {
  (await cookies()).set(COOKIE_ATIVIDADE, String(Date.now()), opcoesCookie);
}

// Encerra a sessão; se o Supabase falhar, os cookies saem do mesmo jeito.
async function encerrar(supabase: SupabaseClient) {
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  const loja = await cookies();
  for (const c of loja.getAll()) if (ehCookieSupabase(c.name)) loja.delete(c.name);
  loja.delete(COOKIE_ATIVIDADE);
}

// Quem é o dono do código. A equipe usa o prefixo FRT.
async function contaDoCodigo(servico: SupabaseClient, codigo: string) {
  if (codigo.startsWith("FRT-")) {
    const { data } = await servico.from("equipe").select("usuario_id, ativo").eq("codigo_acesso", codigo).maybeSingle();
    return data ? { id: data.usuario_id as string, entidadeId: null, liberada: !!data.ativo } : null;
  }
  const { data } = await servico
    .from("usuarios")
    .select("id, ativo, entidade_id, entidades(situacao)")
    .eq("codigo_acesso", codigo)
    .maybeSingle();
  if (!data) return null;
  const entidade = data.entidades as unknown as { situacao: string } | null;
  return {
    id: data.id as string,
    entidadeId: data.entidade_id as string,
    liberada: data.ativo && !!entidade && entidade.situacao !== "suspensa",
  };
}

export async function entrar(_: Estado, formData: FormData): Promise<Estado> {
  const inicio = Date.now();
  const dados = esquemaLogin.safeParse({ codigo: formData.get("codigo"), senha: formData.get("senha") });
  if (!dados.success) return falhar(inicio);

  const segredo = process.env.LOGIN_HASH_SEGREDO;
  const supabase = await clienteSessao();
  const servico = clienteServico();
  if (!segredo || segredo.length < 32 || !supabase || !servico) return { erro: MENSAGEM_INDISPONIVEL };
  const de = await origem();

  // Confere a trava e já conta a tentativa como falha. Erro aqui barra.
  const { data: tentativa, error } = await servico.rpc("iniciar_tentativa_login", {
    p_codigo_hash: hashCodigo(dados.data.codigo, segredo),
    p_ip: de.p_ip,
  });
  if (error || tentativa === null) return falhar(inicio);

  const conta = await contaDoCodigo(servico, dados.data.codigo);
  const email = conta ? (await servico.auth.admin.getUserById(conta.id)).data.user?.email : undefined;
  // Código inexistente também vai ao Auth, para demorar parecido.
  const { data } = await supabase.auth.signInWithPassword({
    email: email ?? `${crypto.randomUUID()}@login.frotta.invalid`,
    password: dados.data.senha,
  });

  let aceito = !!data.user && !!conta?.liberada && data.user.id === conta.id;
  if (aceito) aceito = !(await servico.rpc("concluir_tentativa_login", { p_id: tentativa })).error;
  if (!aceito) {
    if (data.user) await encerrar(supabase);
    await servico.rpc("registrar_falha_login", { p_entidade: conta?.entidadeId ?? null, ...de });
    return falhar(inicio);
  }

  await supabase.rpc("registrar_sessao", { p_acao: "sessao.entrada", ...de });
  await marcarAtividade();
  const pessoa = await pessoaAtual();
  if (!pessoa) {
    await encerrar(supabase);
    return falhar(inicio);
  }
  redirect(proximaTela(pessoa));
}

export type Cadastro = { erro?: string; fator?: string; qr?: string; segredo?: string } | undefined;

// Primeiro acesso com segundo fator: gera o QR Code do aplicativo autenticador.
export async function iniciarFator(): Promise<Cadastro> {
  await exigirPessoa();
  const supabase = (await clienteSessao())!;
  const { data: lista } = await supabase.auth.mfa.listFactors();
  // Cadastro começado e não confirmado impediria um novo.
  for (const f of lista?.all ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "FROTTA" });
  if (error) return { erro: "Não foi possível começar o cadastro. Tente de novo." };
  return { fator: data.id, qr: data.totp.qr_code, segredo: data.totp.secret };
}

export async function confirmarFator(_: Estado, formData: FormData): Promise<Estado> {
  const antes = await exigirPessoa();
  const dados = esquemaFator.safeParse({ fator: formData.get("fator"), numero: formData.get("numero") });
  if (!dados.success) return { erro: "O número tem 6 dígitos." };
  const supabase = (await clienteSessao())!;
  const { data: lista } = await supabase.auth.mfa.listFactors();
  const novo = !lista?.totp.some((f) => f.id === dados.data.fator);
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: dados.data.fator, code: dados.data.numero });
  if (error) return { erro: "Número incorreto. Confira o aplicativo e tente de novo." };
  if (novo) await supabase.rpc("registrar_sessao", { p_acao: "mfa.ativado", ...(await origem()) });
  await marcarAtividade();
  redirect(antes.troca ? "/nova-senha" : "/inicio");
}

export async function trocarSenha(_: Estado, formData: FormData): Promise<Estado> {
  const pessoa = await exigirPessoa();
  // Aqui só a troca da senha provisória.
  const tela = proximaTela(pessoa);
  if (tela !== "/nova-senha") redirect(tela);
  const dados = esquemaNovaSenha.safeParse({ senha: formData.get("senha"), confirmacao: formData.get("confirmacao") });
  if (!dados.success) return { erro: dados.error.issues[0]!.message };

  const supabase = (await clienteSessao())!;
  const servico = clienteServico();
  if (!servico) return { erro: MENSAGEM_INDISPONIVEL };
  const { error } = await supabase.auth.updateUser({ password: dados.data.senha });
  if (error) {
    return { erro: error.code === "same_password" ? "A nova senha precisa ser diferente da atual." : "Não foi possível salvar a senha. Tente de novo." };
  }
  // Só o servidor dispensa a troca (a coluna não tem GRANT para a pessoa).
  const coluna = pessoa.tabela === "equipe" ? "usuario_id" : "id";
  const { error: erroTroca } = await servico.from(pessoa.tabela).update({ troca_senha_obrigatoria: false }).eq(coluna, pessoa.id);
  if (erroTroca) return { erro: "Senha salva, mas não foi possível concluir. Saia e entre com a senha nova." };
  // Outras sessões abertas com a senha provisória caem.
  await supabase.auth.signOut({ scope: "others" });
  await supabase.rpc("registrar_sessao", { p_acao: "senha.trocada", ...(await origem()) });
  redirect("/inicio");
}

export async function sair() {
  const supabase = await clienteSessao();
  if (supabase) {
    await supabase.rpc("registrar_sessao", { p_acao: "sessao.saida", ...(await origem()) });
    await encerrar(supabase);
  }
  redirect("/entrar");
}
