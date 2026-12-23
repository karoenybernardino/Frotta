import "server-only";
import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { clienteServico, clienteSessao } from "@/lib/supabase/servidor";
import { hashCodigo, ipDaRequisicao, MENSAGEM_INDISPONIVEL } from "./regras";
import type { Pessoa } from "./sessao";

// Confere de novo a senha de quem já entrou, para os atos que pedem (assinar, excluir).
export async function conferirSenha(pessoa: Pessoa, senha: string) {
  const falha = { erro: "Não foi possível conferir a senha. Tente de novo." };
  const segredo = process.env.LOGIN_HASH_SEGREDO;
  const supabase = await clienteSessao();
  const servico = clienteServico();
  if (!segredo || segredo.length < 32 || !supabase || !servico) return { erro: MENSAGEM_INDISPONIVEL };
  const coluna = pessoa.tabela === "equipe" ? "usuario_id" : "id";
  const { data: conta } = await supabase.from(pessoa.tabela).select("codigo_acesso").eq(coluna, pessoa.id).maybeSingle();
  const email = (await supabase.auth.getUser()).data.user?.email;
  if (!conta || !email) return falha;

  const h = await headers();
  const ip = ipDaRequisicao(h);
  // Mesma trava do login: senha chutada não ganha tentativas a mais.
  const { data: tentativa, error } = await servico.rpc("iniciar_tentativa_login", { p_codigo_hash: hashCodigo(conta.codigo_acesso, segredo), p_ip: ip });
  if (error) return { erro: MENSAGEM_INDISPONIVEL };
  if (tentativa === null) return { erro: "Muitas tentativas erradas. Espere 15 minutos e tente de novo." };

  const conferencia = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: erroSenha } = await conferencia.auth.signInWithPassword({ email, password: senha });
  if (erroSenha) {
    return erroSenha.code === "invalid_credentials" ? { erro: "A senha não confere. Depois de 5 tentativas erradas, espere 15 minutos." } : falha;
  }
  await conferencia.auth.signOut({ scope: "local" });
  if ((await servico.rpc("concluir_tentativa_login", { p_id: tentativa })).error) return { erro: MENSAGEM_INDISPONIVEL };
  return { servico, ip, aparelho: h.get("user-agent")?.slice(0, 300) ?? null };
}
