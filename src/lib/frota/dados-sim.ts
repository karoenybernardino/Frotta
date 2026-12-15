import "server-only";
// Lê a frota que o RLS deixa ver, no formato de src/lib/sim/frota.ts.
import type { AbastecimentoSim, FrotaSim, VeiculoSim } from "@/lib/sim/frota";
import { um } from "./comum";
import type { clienteSessao } from "@/lib/supabase/servidor";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

type LinhaDestinacao = Omit<FrotaSim["destinacoes"][number], "orgao" | "unidade"> & {
  unidades_orcamentarias: { codigo: string; orgaos: { codigo: string } };
};

/** O abastecimento do SIM com o que a lista mostra: hora e alertas. */
export type AbastecimentoLinha = AbastecimentoSim & { hora: string | null; alertas: string[] };
type LinhaAbastecimento = Omit<AbastecimentoLinha, "tipo_doc_fornecedor" | "doc_fornecedor" | "nome_fornecedor"> & {
  fornecedores: { tipo_doc: string; documento: string; nome: string } | { tipo_doc: string; documento: string; nome: string }[];
};

const PAGINA = 1000;
const CAMPOS_ABASTECIMENTO =
  "id, veiculo_id, destinacao_id, data, hora, odometro, combustivel, unidade_medida, quantidade::text, preco_unitario::text, valor_total::text, tipo_pagamento, cpf_responsavel, nome_responsavel, alertas, ja_no_sim, fornecedores(tipo_doc, documento, nome)";

/** Os abastecimentos (sem cancelados) de um mês de remessa, em páginas de 1000. */
async function abastecimentosDoMes(supabase: Banco, mes: string): Promise<AbastecimentoLinha[] | null> {
  const linhas: AbastecimentoLinha[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await supabase
      .from("abastecimentos")
      .select(CAMPOS_ABASTECIMENTO)
      .eq("referencia", Number(mes))
      .is("cancelado_em", null)
      .order("data")
      .order("odometro")
      .range(de, de + PAGINA - 1);
    if (error) return null;
    for (const { fornecedores, ...a } of data as unknown as LinhaAbastecimento[]) {
      const f = um(fornecedores);
      // Quem não lê fornecedores (RLS) vê o lançamento com o fornecedor em branco.
      linhas.push({ ...a, hora: a.hora?.slice(0, 5) ?? null, tipo_doc_fornecedor: f?.tipo_doc ?? "", doc_fornecedor: f?.documento ?? "", nome_fornecedor: f?.nome ?? "" });
    }
    if (data.length < PAGINA) return linhas;
  }
}

// shortcut: o PostgREST devolve até 1000 linhas por consulta; paginar antes de frota maior que isso.
// Com `mes` (AAAAMM), a frota leva os abastecimentos dele (a 994); sem, não leva.
export async function frotaParaSim(supabase: Banco, mes?: string): Promise<(Omit<FrotaSim, "abastecimentos"> & { abastecimentos: AbastecimentoLinha[] }) | null> {
  const [entidade, veiculos, destinacoes, baixas, locacoes, cessoes, abastecimentos] = await Promise.all([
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
    mes ? abastecimentosDoMes(supabase, mes) : Promise.resolve([] as AbastecimentoLinha[]),
  ]);
  if (!abastecimentos || entidade.error || veiculos.error || destinacoes.error || baixas.error || locacoes.error || cessoes.error) return null;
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
    abastecimentos,
  };
}
