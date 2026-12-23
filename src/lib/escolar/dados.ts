import "server-only";
import { clienteSessao } from "@/lib/supabase/servidor";
import type { CustoRota } from "./regras";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

export async function moduloEscolar(supabase: Banco, entidadeId: string) {
  const { data } = await supabase.from("entidade_modulos").select("ativo").eq("entidade_id", entidadeId).eq("modulo", "escolar_pacientes").maybeSingle();
  return !!data?.ativo;
}

export const inicioMes = (m: string) => `${m.slice(0, 4)}-${m.slice(4)}-01`;
export const fimMes = (m: string) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(4)), 0)).toISOString().slice(0, 10);

export async function custosRotas(supabase: Banco, de: string, ate: string) {
  const { data, error } = await supabase.rpc("custos_rotas", { p_de: inicioMes(de), p_ate: fimMes(ate) });
  return error ? null : (data as CustoRota[]);
}

export async function fimAnoLetivo(supabase: Banco) {
  const { data, error } = await supabase.from("anos_letivos").select("fim").maybeSingle();
  if (error) throw new Error("Não foi possível carregar o ano letivo.");
  return (data?.fim ?? null) as string | null;
}
