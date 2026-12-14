import "server-only";
// Lê a frota que o RLS deixa ver, no formato de src/lib/sim/frota.ts.
import type { FrotaSim, VeiculoSim } from "@/lib/sim/frota";
import type { clienteSessao } from "@/lib/supabase/servidor";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

type LinhaDestinacao = Omit<FrotaSim["destinacoes"][number], "orgao" | "unidade"> & {
  unidades_orcamentarias: { codigo: string; orgaos: { codigo: string } };
};

// shortcut: o PostgREST devolve até 1000 linhas por consulta; paginar antes de frota maior que isso.
export async function frotaParaSim(supabase: Banco): Promise<FrotaSim | null> {
  const [entidade, veiculos, destinacoes, baixas, locacoes, cessoes] = await Promise.all([
    supabase.from("entidades").select("municipio_codigo, tipo").single(),
    supabase.from("veiculos").select("*"),
    supabase
      .from("destinacoes")
      .select("id, veiculo_id, exercicio, data_inclusao, odometro, finalidade, referencia, ja_no_sim, unidades_orcamentarias(codigo, orgaos(codigo))"),
    supabase.from("baixas").select("destinacao_id, veiculo_id, data, motivo, odometro, ja_no_sim"),
    supabase
      .from("locacoes")
      .select("veiculo_id, cpf_gestor, numero, data_contrato, tipo_doc_locador, doc_locador, nome_locador, forma_cobranca, custo_unitario::text, inclui_manutencao, inclui_motorista, inclui_combustivel, ja_no_sim"),
    supabase.from("cessoes").select("veiculo_id, numero, data_termo, municipio_cedente, inicio, fim_previsto, cpf_cessionario, nome_cessionario, objeto, ja_no_sim"),
  ]);
  if (entidade.error || veiculos.error || destinacoes.error || baixas.error || locacoes.error || cessoes.error) return null;
  return {
    municipio: entidade.data.municipio_codigo,
    veiculos: veiculos.data as VeiculoSim[],
    destinacoes: (destinacoes.data as unknown as LinhaDestinacao[]).map(({ unidades_orcamentarias: u, ...d }) => ({
      ...d,
      orgao: u.orgaos.codigo,
      unidade: u.codigo,
    })),
    baixas: baixas.data,
    locacoes: locacoes.data as unknown as FrotaSim["locacoes"],
    cessoes: cessoes.data,
  };
}
