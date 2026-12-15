import "server-only";
// Lê o mês do jeito que o RLS deixa ver e confere com a regra do SIM (src/lib/sim).
import { frotaParaSim } from "@/lib/frota/dados-sim";
import { conferirFrota } from "@/lib/sim/frota";
import type { ErroSim } from "@/lib/sim/tipos";
import type { clienteSessao } from "@/lib/supabase/servidor";
import { listarErros, type Resumo } from "./fechamento";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

export type Fechamento = {
  id: string;
  referencia: number;
  situacao: "fechado" | "entregue" | "reaberto";
  resumo: Resumo;
  fechado_em: string;
  recebedor_nome: string | null;
  entrega_data: string | null;
  entregue_em: string | null;
};
export const CAMPOS_FECHAMENTO = "id, referencia, situacao, resumo, fechado_em, recebedor_nome, entrega_data, entregue_em";

/** A frota do mês, o pacote conferido, os erros em linhas e o fechamento ativo (se houver). */
export async function conferirMes(supabase: Banco, mes: string) {
  const [frota, entidade, fechamento] = await Promise.all([
    frotaParaSim(supabase, mes),
    supabase.from("entidades").select("tipo").single(),
    supabase.from("fechamentos").select(CAMPOS_FECHAMENTO).eq("referencia", Number(mes)).neq("situacao", "reaberto").maybeSingle(),
  ]);
  if (!frota || entidade.error || fechamento.error) return null;
  const pacote = conferirFrota(frota, mes, entidade.data.tipo as "P" | "C");

  const porRenavam = new Map(frota.veiculos.map((v) => [v.renavam, v]));
  const veiculoDe = (e: ErroSim) => (e.tabela ? porRenavam.get(pacote.lote[e.tabela]?.[e.linha - 1]?.renavam ?? null) : undefined);
  // Os mapas do pacote guardam o mesmo objeto de erro: a identidade diz de qual lançamento ele é.
  const dono = (mapa: Map<string, ErroSim[]>) => new Map([...mapa].flatMap(([id, lista]) => lista.map((e) => [e, id] as const)));
  const deAbastecimento = dono(pacote.errosPorAbastecimento);
  const deLinhaOs = dono(pacote.errosPorOrdem);
  const osDaLinha = new Map(frota.ordens.map((l) => [l.id, l.os_id]));

  const erros = listarErros(pacote.erros, {
    placaDaLinha: (e) => {
      const v = veiculoDe(e);
      return v ? (v.placa ?? v.modelo) : null;
    },
    veiculoDaLinha: (e) => veiculoDe(e)?.id ?? null,
    abastecimentoDaLinha: (e) => deAbastecimento.get(e) ?? null,
    ordemDaLinha: (e) => osDaLinha.get(deLinhaOs.get(e) ?? "") ?? null,
  });
  return { frota, pacote, erros, fechamento: fechamento.data as Fechamento | null };
}
