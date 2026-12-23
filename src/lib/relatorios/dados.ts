import "server-only";
import { conferirMes } from "@/lib/fechamento/dados";
import { CODIGOS, nomeMes, TABELAS_FROTA } from "@/lib/fechamento/fechamento";
import { decimal1, decimal2, kmPorLitro, soma, type LinhaConsumo } from "@/lib/painel/painel";
import type { clienteSessao } from "@/lib/supabase/servidor";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

export type Relatorio = {
  titulo: string;
  texto: string;
  cabecalho: string[];
  /** Colunas à direita (números). */
  numericas: number[];
  linhas: string[][];
  total?: string[];
  nota: string;
};

const n0 = (v: number | string) => Number(v).toLocaleString("pt-BR");

/** Abastecimento por veículo no mês (litros), com o filtro de secretaria. */
export async function relatorioAbastecimento(supabase: Banco, mes: string, secretaria: string, veiculo = ""): Promise<Relatorio | null> {
  const [consumo, veiculos] = await Promise.all([
    supabase.from("consumo_veiculo_mes").select("veiculo_id, referencia, abastecimentos, litros::text, valor::text, km_inicial, km_final, litros_rodados::text").eq("referencia", Number(mes)).limit(1000),
    supabase.from("veiculos_situacao").select("id, placa, marca, modelo, uo_nome").limit(1000),
  ]);
  if (consumo.error || veiculos.error) return null;
  const porId = new Map(veiculos.data.map((v) => [v.id, v]));
  const dados = (consumo.data as unknown as LinhaConsumo[])
    .map((c) => ({ c, v: porId.get(c.veiculo_id) }))
    .filter(({ c, v }) => (!secretaria || (v?.uo_nome ?? "") === secretaria) && (!veiculo || c.veiculo_id === veiculo))
    .sort((a, b) => (a.v?.placa ?? a.v?.modelo ?? "").localeCompare(b.v?.placa ?? b.v?.modelo ?? ""));
  const linhas = dados.map(({ c, v }) => {
    const km = kmPorLitro(c);
    return [
      v?.placa ?? "Sem placa", `${v?.marca ?? ""} ${v?.modelo ?? ""}`.trim(), v?.uo_nome ?? "", String(c.abastecimentos), decimal1(Number(c.litros)),
      decimal2(c.valor), n0(c.km_inicial), n0(c.km_final), km === null ? "sem dado" : decimal1(km),
    ];
  });
  const lista = dados.map((d) => d.c);
  return {
    titulo: "Relatório de abastecimento",
    texto: `Por veículo, em ${nomeMes(mes)}${secretaria ? `, ${secretaria}` : ""}. Só abastecimento em litros.`,
    cabecalho: ["Placa", "Veículo", "Secretaria", "Abastec.", "Litros", "Valor (R$)", "Km inicial", "Km final", "km/l"],
    numericas: [3, 4, 5, 6, 7, 8],
    linhas,
    total: linhas.length
      ? ["Total da lista", "", "", String(lista.reduce((s, c) => s + c.abastecimentos, 0)), decimal1(lista.reduce((s, c) => s + Number(c.litros), 0)), decimal2(soma(lista.map((c) => c.valor))), "", "", ""]
      : undefined,
    nota: `${linhas.length} ${linhas.length === 1 ? "veículo abasteceu" : "veículos abasteceram"} no mês. km/l usa os abastecimentos do mês, sem o primeiro; veículo com um abastecimento só fica "sem dado".`,
  };
}

/** Situação dos arquivos do SIM do mês, por tabela. */
export async function relatorioSim(supabase: Banco, mes: string): Promise<Relatorio | null> {
  const mesConferido = await conferirMes(supabase, mes);
  if (!mesConferido) return null;
  const { pacote, erros, fechamento } = mesConferido;
  return {
    titulo: "Arquivos SIM do mês",
    texto: `Situação dos arquivos de ${nomeMes(mes)} e o que falta corrigir.${fechamento ? ` Mês ${fechamento.situacao === "entregue" ? "entregue" : "fechado"}.` : ""}`,
    cabecalho: ["Tabela", "Arquivo", "Registros", "Situação"],
    numericas: [2],
    linhas: CODIGOS.map((c) => {
      const registros = pacote.lote[c]?.length ?? 0;
      const doCodigo = erros.filter((e) => e.tabela === c).length;
      return [c, TABELAS_FROTA[c].nome, String(registros), doCodigo ? `${doCodigo} ${doCodigo === 1 ? "erro" : "erros"}` : registros ? "Sem erro" : "Nada no mês"];
    }),
    nota: "Erros impedem a geração dos arquivos. Veja em Erros de validação, no Fechamento do mês.",
  };
}
