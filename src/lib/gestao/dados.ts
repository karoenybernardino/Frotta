import "server-only";
import type { clienteSessao } from "@/lib/supabase/servidor";
import type { LinhaCusto } from "./gestao";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

/** Último dia do mês AAAAMM, como AAAA-MM-DD. */
export const fimDoMes = (mes: string) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(4)), 0)).toISOString().slice(0, 10);
export const inicioDoMes = (mes: string) => `${mes.slice(0, 4)}-${mes.slice(4)}-01`;

/** Custo e uso por veículo entre duas datas. Só gestor geral, controle interno e prefeito (o banco confere). Null se falhar. */
export async function custosVeiculos(supabase: Banco, de: string, ate: string): Promise<LinhaCusto[] | null> {
  const { data, error } = await supabase.rpc("custos_veiculos", { p_de: de, p_ate: ate });
  return error ? null : (data as LinhaCusto[]);
}
