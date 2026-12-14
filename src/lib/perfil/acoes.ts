"use server";

import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { hashCodigo, ipDaRequisicao, MENSAGEM_INDISPONIVEL } from "@/lib/acesso/regras";
import { exigirSessao } from "@/lib/acesso/sessao";
import { clienteServico, clienteSessao } from "@/lib/supabase/servidor";
import { esquemaTrocaSenha } from "./regras";

export type Estado = { erro?: string; ok?: string } | undefined;

const NAO_SALVOU = "Não foi possível salvar a senha. Tente de novo.";

export async function trocarMinhaSenha(_: Estado, formData: FormData): Promise<Estado> {
  const pessoa = await exigirSessao();
  const dados = esquemaTrocaSenha.safeParse({
    atual: formData.get("atual"),
    senha: formData.get("senha"),
    confirmacao: formData.get("confirmacao"),
  });
  if (!dados.success) return { erro: dados.error.issues[0]!.message };

  const segredo = process.env.LOGIN_HASH_SEGREDO;
  const supabase = await clienteSessao();
  const servico = clienteServico();
  if (!segredo || segredo.length < 32 || !supabase || !servico) return { erro: MENSAGEM_INDISPONIVEL };

  const coluna = pessoa.tabela === "equipe" ? "usuario_id" : "id";
  const { data: conta } = await supabase.from(pessoa.tabela).select("codigo_acesso").eq(coluna, pessoa.id).maybeSingle();
  const email = (await supabase.auth.getUser()).data.user?.email;
  if (!conta || !email) return { erro: NAO_SALVOU };

  const h = await headers();
  const de = { p_ip: ipDaRequisicao(h), p_aparelho: h.get("user-agent")?.slice(0, 300) ?? null };

  // Mesma trava do login, no mesmo contador: sessão roubada não ganha tentativas a mais.
  const { data: tentativa, error } = await servico.rpc("iniciar_tentativa_login", {
    p_codigo_hash: hashCodigo(conta.codigo_acesso, segredo),
    p_ip: de.p_ip,
  });
  if (error) return { erro: MENSAGEM_INDISPONIVEL };
  if (tentativa === null) return { erro: "Muitas tentativas erradas. Espere 15 minutos e tente de novo." };

  // Confere a senha atual num cliente descartável: entrar pelo da pessoa trocaria
  // os cookies por uma sessão sem segundo fator.
  const conferencia = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: erroAtual } = await conferencia.auth.signInWithPassword({ email, password: dados.data.atual });
  if (erroAtual) {
    return erroAtual.code === "invalid_credentials"
      ? { erro: "A senha atual não confere. Depois de 5 tentativas erradas, espere 15 minutos." }
      : { erro: NAO_SALVOU };
  }
  await conferencia.auth.signOut({ scope: "local" });
  if ((await servico.rpc("concluir_tentativa_login", { p_id: tentativa })).error) return { erro: MENSAGEM_INDISPONIVEL };

  const { error: erroSenha } = await supabase.auth.updateUser({ password: dados.data.senha });
  if (erroSenha) return { erro: erroSenha.code === "same_password" ? "A nova senha precisa ser diferente da atual." : NAO_SALVOU };

  await supabase.rpc("registrar_sessao", { p_acao: "senha.trocada", ...de });
  const { error: erroOutras } = await supabase.auth.signOut({ scope: "others" });
  if (erroOutras) return { erro: "Senha trocada, mas não foi possível encerrar as outras sessões. Saia e entre de novo." };
  return { ok: "Senha trocada. As sessões abertas em outros aparelhos foram encerradas." };
}
