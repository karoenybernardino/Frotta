import "server-only";
import type { clienteSessao } from "@/lib/supabase/servidor";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

/** Unidades orçamentárias de um ano, para as listas de escolha. */
export async function unidadesDoAno(supabase: Banco, ano: number) {
  const { data, error } = await supabase
    .from("unidades_orcamentarias")
    .select("id, codigo, nome, orgaos!inner(codigo, exercicio)")
    .eq("orgaos.exercicio", ano);
  if (error) throw new Error("Não foi possível carregar as unidades.");
  return (data as unknown as { id: string; codigo: string; nome: string; orgaos: { codigo: string } }[])
    .map((u) => ({ id: u.id, nome: `${u.orgaos.codigo}.${u.codigo} ${u.nome}` }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
