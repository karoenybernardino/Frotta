"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { hashCodigo, ipDaRequisicao, MENSAGEM_INDISPONIVEL } from "@/lib/acesso/regras";
import { exigirPapel, exigirSessao } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { clienteServico, clienteSessao } from "@/lib/supabase/servidor";
import { chamar, traduzir, type Estado } from "@/lib/uso/rpc";
import { esquemaAssinar, esquemaCancelarAssinatura, esquemaPedirAssinatura, esquemaRecusar } from "./assinatura";

export type { Estado };

const PERFIS = ["gestor_geral", "responsavel_transporte", "fiscal_contrato", "controle_interno", "administrador", "solicitante", "motorista", "guarda"];

export async function pedirAssinatura(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel(...PERFIS);
  const d = esquemaPedirAssinatura.safeParse({ ...Object.fromEntries(formData), assinantes: formData.getAll("assinantes") });
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "pedir_assinatura",
    { p_documento: d.data.documento, p_assinantes: d.data.assinantes, p_prazo: d.data.prazo || null, p_recado: d.data.recado || null },
    "Você não pode pedir assinatura deste documento.",
  );
  if (erro) return erro;
  revalidatePath("/assinaturas");
  return { ok: "Pedido de assinatura enviado." };
}

export async function recusarAssinatura(_: Estado, formData: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaRecusar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("recusar_assinatura", { p_id: d.data.id, p_motivo: d.data.motivo }, "Só quem foi chamado a assinar pode recusar.");
  if (erro) return erro;
  revalidatePath("/assinaturas");
  return { ok: "Assinatura recusada." };
}

export async function cancelarAssinatura(_: Estado, formData: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaCancelarAssinatura.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar("cancelar_assinatura", { p_id: d.data.id }, "Só quem pediu a assinatura pode cancelar.");
  if (erro) return erro;
  revalidatePath("/assinaturas");
  return { ok: "Pedido cancelado." };
}

// Assina com a senha do FROTTA: o servidor confere a senha e só então chama a função que o navegador não alcança.
export async function assinarSelecionados(_: Estado, formData: FormData): Promise<Estado> {
  const pessoa = await exigirSessao();
  const d = esquemaAssinar.safeParse({ ...Object.fromEntries(formData), ids: formData.getAll("ids") });
  if (!d.success) return primeiroErro(d.error);

  const segredo = process.env.LOGIN_HASH_SEGREDO;
  const supabase = await clienteSessao();
  const servico = clienteServico();
  if (!segredo || segredo.length < 32 || !supabase || !servico) return { erro: MENSAGEM_INDISPONIVEL };
  const coluna = pessoa.tabela === "equipe" ? "usuario_id" : "id";
  const { data: conta } = await supabase.from(pessoa.tabela).select("codigo_acesso").eq(coluna, pessoa.id).maybeSingle();
  const email = (await supabase.auth.getUser()).data.user?.email;
  if (!conta || !email) return { erro: "Não foi possível assinar. Tente de novo." };

  const h = await headers();
  const ip = ipDaRequisicao(h);
  // Mesma trava do login: senha chutada não ganha tentativas a mais.
  const { data: tentativa, error } = await servico.rpc("iniciar_tentativa_login", { p_codigo_hash: hashCodigo(conta.codigo_acesso, segredo), p_ip: ip });
  if (error) return { erro: MENSAGEM_INDISPONIVEL };
  if (tentativa === null) return { erro: "Muitas tentativas erradas. Espere 15 minutos e tente de novo." };

  const conferencia = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: erroSenha } = await conferencia.auth.signInWithPassword({ email, password: d.data.senha });
  if (erroSenha) {
    return erroSenha.code === "invalid_credentials"
      ? { erro: "A senha não confere. Depois de 5 tentativas erradas, espere 15 minutos." }
      : { erro: "Não foi possível assinar. Tente de novo." };
  }
  await conferencia.auth.signOut({ scope: "local" });
  if ((await servico.rpc("concluir_tentativa_login", { p_id: tentativa })).error) return { erro: MENSAGEM_INDISPONIVEL };

  let feitas = 0;
  for (const id of d.data.ids) {
    const { error: falha } = await servico.rpc("assinar_documento", {
      p_id: id, p_usuario: pessoa.id, p_cargo: d.data.cargo, p_ip: ip, p_aparelho: h.get("user-agent")?.slice(0, 300) ?? null,
    });
    if (falha) {
      revalidatePath("/assinaturas");
      const t = traduzir(falha, "Você não pode assinar este documento.")?.erro ?? "Não foi possível assinar.";
      return { erro: feitas ? `${feitas} assinado${feitas === 1 ? "" : "s"}. O próximo parou: ${t}` : t };
    }
    feitas += 1;
  }
  revalidatePath("/assinaturas");
  return { ok: feitas === 1 ? "Documento assinado." : `${feitas} documentos assinados.` };
}
