import "server-only";
// Leituras do banco para o abastecimento. O RLS decide o que a pessoa vê.
import { um } from "@/lib/frota/comum";
import type { clienteSessao } from "@/lib/supabase/servidor";
import type { ContratoPreco, Leitura } from "./alertas";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

/** Os últimos abastecimentos do veículo até a data, sem os cancelados, do mais novo ao mais velho. */
export async function anterioresDoVeiculo(supabase: Banco, veiculo: string, ate: string, limite = 5): Promise<Leitura[]> {
  const { data, error } = await supabase
    .from("abastecimentos")
    .select("data, hora, odometro, quantidade::text")
    .eq("veiculo_id", veiculo)
    .is("cancelado_em", null)
    .lte("data", ate)
    .order("data", { ascending: false })
    .order("hora", { ascending: false, nullsFirst: false })
    .limit(limite);
  if (error) throw new Error("Não foi possível ler os abastecimentos anteriores.");
  return (data as unknown as Leitura[]).map((a) => ({ ...a, hora: a.hora?.slice(0, 5) ?? null }));
}

export async function contratosComPreco(supabase: Banco): Promise<ContratoPreco[]> {
  const { data, error } = await supabase.from("contratos").select("fornecedor_id, inicio, fim, precos");
  if (error) throw new Error("Não foi possível ler os contratos.");
  return data as unknown as ContratoPreco[];
}

export async function limitesDaEntidade(supabase: Banco): Promise<Record<string, string>> {
  const { data } = await supabase.from("regras_alerta").select("limites").maybeSingle();
  return (data?.limites ?? {}) as Record<string, string>;
}

/** Categorias de anexo de cada lançamento do mês (AAAAMM), em páginas de 1000. */
export async function provasDoMes(supabase: Banco, mes: string): Promise<Map<string, string[]>> {
  const mapa = new Map<string, string[]>();
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase
      .from("abastecimento_provas")
      .select("id, provas")
      .eq("referencia", Number(mes))
      .order("id")
      .range(de, de + 999);
    if (error) throw new Error("Não foi possível ler as provas dos abastecimentos.");
    for (const p of data) mapa.set(p.id, p.provas);
    if (data.length < 1000) return mapa;
  }
}

export { um };
