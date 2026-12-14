import "server-only";
import type { clienteSessao } from "@/lib/supabase/servidor";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

/** Veículos de um vínculo, com a marca de quem já tem contrato ou termo. */
export async function veiculosDoVinculo(supabase: Banco, vinculo: "L" | "C") {
  const tabela = vinculo === "L" ? "locacoes" : "cessoes";
  const { data, error } = await supabase
    .from("veiculos")
    .select(`id, placa, marca, modelo, ${tabela}(id)`)
    .eq("vinculacao", vinculo)
    .order("placa");
  if (error) throw new Error("Não foi possível carregar os veículos.");
  return (data as unknown as Record<string, unknown>[]).map((v) => ({
    id: v.id as string,
    nome: `${v.placa ?? "Sem placa"} · ${v.marca} ${v.modelo}`,
    semContrato: (v[tabela] as unknown[]).length === 0,
  }));
}
