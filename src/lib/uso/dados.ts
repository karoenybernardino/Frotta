import "server-only";
import { clienteSessao } from "@/lib/supabase/servidor";

// Listas para os campos de escolha. O RLS já limita ao que a pessoa pode ver.
export async function opcoes() {
  const supabase = (await clienteSessao())!;
  const [unidades, veiculos, condutores, usuarios] = await Promise.all([
    supabase.from("unidades").select("id, nome").order("nome"),
    // shortcut: 500 veículos; frota maior pede busca por placa (9d).
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
    supabase.rpc("condutores_disponiveis"),
    supabase.from("usuarios").select("id, nome").eq("ativo", true).order("nome"),
  ]);
  if (unidades.error || veiculos.error || condutores.error) throw new Error("Não foi possível carregar as listas.");
  return {
    unidades: unidades.data,
    veiculos: veiculos.data,
    condutores: (condutores.data ?? []) as { id: string; nome: string; cnh_categoria: string; cnh_validade: string; unidade_id: string }[],
    usuarios: usuarios.data ?? [],
  };
}

export const nomeVeiculo = (v: { placa: string | null; modelo: string } | null | undefined) => (v ? (v.placa ?? v.modelo) : "Veículo");
