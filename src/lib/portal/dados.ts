import "server-only";
import { cache } from "react";
import { clienteSessao } from "@/lib/supabase/servidor";
import { cnpjValido, type Dados, type Entidade, type Recurso } from "./regras";

// Leitura pública pela função portal_dados. Null: portal desligado ou endereço errado.
async function ler(cnpj: string, recurso: string, mes?: string): Promise<unknown> {
  if (!cnpjValido(cnpj)) return null;
  const supabase = await clienteSessao();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("portal_dados", { p_cnpj: cnpj, p_recurso: recurso, p_mes: mes ? `${mes}-01` : null });
  if (error) throw new Error("Não foi possível carregar o portal.");
  return data;
}

export const entidadeDoPortal = cache(async (cnpj: string) => (await ler(cnpj, "entidade")) as Entidade | null);
export const dadosDoPortal = async <R extends Recurso>(cnpj: string, recurso: R, mes?: string) => (await ler(cnpj, recurso, mes)) as Dados[R] | null;

export const siteOficial = cache(async (cnpj: string) => {
  const supabase = cnpjValido(cnpj) ? await clienteSessao() : null;
  if (!supabase) return null;
  const { data } = await supabase.rpc("portal_site_oficial", { p_cnpj: cnpj });
  return data as string | null;
});
