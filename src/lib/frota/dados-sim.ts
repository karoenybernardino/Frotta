import "server-only";
// Lê a frota que o RLS deixa ver, no formato de src/lib/sim/frota.ts.
import type { AbastecimentoSim, FrotaSim, OrdemServicoSim, VeiculoSim } from "@/lib/sim/frota";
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

/** A linha da OS do SIM com o que a lista mostra: situação e conclusão. */
export type OrdemLinha = OrdemServicoSim & { os_id: string; situacao: string; data_conclusao: string | null };
type Oficina = { tipo_doc: string; documento: string; nome: string };
type LinhaOrdem = {
  id: string; os_id: string; veiculo_id: string; destinacao_id: string; data: string; odometro: number; valor_total: string; descricao: string; ja_no_sim: boolean;
  ordens_servico: OrdemCabecalho | OrdemCabecalho[];
};
type OrdemCabecalho = {
  numero: string; empenho_numero: string; empenho_data: string; cpf_responsavel: string; nome_responsavel: string; situacao: string; data_conclusao: string | null;
  fornecedores: Oficina | Oficina[] | null;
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

const CAMPOS_ORDEM =
  "id, os_id, veiculo_id, destinacao_id, data, odometro, valor_total::text, descricao, ja_no_sim, ordens_servico(numero, empenho_numero, empenho_data, cpf_responsavel, nome_responsavel, situacao, data_conclusao, fornecedores(tipo_doc, documento, nome))";

/** As linhas de OS (sem canceladas) do mês da OS, em páginas de 1000. */
async function ordensDoMes(supabase: Banco, mes: string): Promise<OrdemLinha[] | null> {
  const linhas: OrdemLinha[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await supabase
      .from("os_veiculos")
      .select(CAMPOS_ORDEM)
      .eq("referencia", Number(mes))
      .is("cancelado_em", null)
      .order("data")
      .order("id")
      .range(de, de + PAGINA - 1);
    if (error) return null;
    for (const l of data as unknown as LinhaOrdem[]) {
      const o = um(l.ordens_servico);
      if (!o) continue;
      // Quem não lê fornecedores (RLS) vê a ordem com a oficina em branco.
      const f = um(o.fornecedores);
      linhas.push({
        id: l.id, os_id: l.os_id, veiculo_id: l.veiculo_id, destinacao_id: l.destinacao_id, numero: o.numero, data_os: l.data,
        odometro: l.odometro, valor_total: l.valor_total, descricao: l.descricao, tipo_doc_prestador: f?.tipo_doc ?? "",
        doc_prestador: f?.documento ?? "", nome_prestador: f?.nome ?? "", data_empenho: o.empenho_data, numero_empenho: o.empenho_numero,
        cpf_responsavel: o.cpf_responsavel, nome_responsavel: o.nome_responsavel, ja_no_sim: l.ja_no_sim,
        situacao: o.situacao, data_conclusao: o.data_conclusao,
      });
    }
    if (data.length < PAGINA) return linhas;
  }
}

// shortcut: o PostgREST devolve até 1000 linhas por consulta; paginar antes de frota maior que isso.
// Com `mes` (AAAAMM), a frota leva os abastecimentos (994) e as ordens de serviço (995) dele; sem, não leva.
export async function frotaParaSim(
  supabase: Banco,
  mes?: string,
): Promise<(Omit<FrotaSim, "abastecimentos" | "ordens"> & { abastecimentos: AbastecimentoLinha[]; ordens: OrdemLinha[] }) | null> {
  const [entidade, veiculos, destinacoes, baixas, locacoes, cessoes, abastecimentos, ordens] = await Promise.all([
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
    mes ? ordensDoMes(supabase, mes) : Promise.resolve([] as OrdemLinha[]),
  ]);
  if (!abastecimentos || !ordens || entidade.error || veiculos.error || destinacoes.error || baixas.error || locacoes.error || cessoes.error) return null;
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
    ordens,
  };
}
