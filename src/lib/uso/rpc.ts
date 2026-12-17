import "server-only";
import { clienteSessao } from "@/lib/supabase/servidor";

export type Estado = { erro?: string; ok?: string } | undefined;

// P0001 são as travas do banco, escritas para a tela; o resto não sai.
export const traduzir = (e: { code: string; message: string }, semPermissao: string): Estado => ({
  erro: e.code === "P0001" ? e.message : e.code === "42501" ? semPermissao : "Não foi possível salvar. Tente de novo.",
});

/** Chama a função do banco com a sessão da pessoa; quem confere o papel é o banco. */
export async function chamar(nome: string, args: Record<string, unknown>, semPermissao: string) {
  const { data, error } = await (await clienteSessao())!.rpc(nome, args);
  return { data, erro: error ? traduzir(error, semPermissao) : null };
}
