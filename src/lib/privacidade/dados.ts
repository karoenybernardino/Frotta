import "server-only";
import { clienteSessao } from "@/lib/supabase/servidor";
import type { Entidade } from "./politica";

export async function politicaDaEntidade(cnpj: string): Promise<Entidade | null> {
  if (!/^\d{14}$/.test(cnpj)) return null;
  const supabase = await clienteSessao();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("politica_da_entidade", { p_cnpj: cnpj });
  if (error) throw new Error("Não foi possível carregar a política.");
  return data as Entidade | null;
}
