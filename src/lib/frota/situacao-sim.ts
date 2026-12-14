// Coluna "Dados do SIM": o que falta para o veículo sair sem erro no arquivo.
import { conferirFrota, type FrotaSim } from "@/lib/sim/frota";

type Selo = { nivel: "ok" | "aviso" | "erro" | "neutro"; texto: string };

export function dadosDoSim(frota: FrotaSim, ids: string[]) {
  const porId = new Map(frota.veiculos.map((v) => [v.id, v]));
  const comDestinacao = new Set(frota.destinacoes.map((d) => d.veiculo_id));
  // Um pacote por mês de entrada, não um por veículo.
  const pacotes = new Map<string, ReturnType<typeof conferirFrota>>();
  return new Map<string, Selo>(
    ids.map((id) => {
      const v = porId.get(id);
      if (!v?.renavam) return [id, { nivel: "neutro", texto: "Não vai ao SIM" }];
      if (!comDestinacao.has(id)) return [id, { nivel: "aviso", texto: "Falta a destinação" }];
      if (v.ja_no_sim) return [id, { nivel: "ok", texto: "Já no TCE" }];
      const mes = v.data_entrada.slice(0, 7).replace("-", "");
      let pacote = pacotes.get(mes);
      if (!pacote) pacotes.set(mes, (pacote = conferirFrota(frota, mes, "P")));
      const erros = pacote.errosPorVeiculo.get(id)?.length ?? 0;
      return [id, erros ? { nivel: "erro", texto: `${erros} ${erros === 1 ? "erro" : "erros"}` } : { nivel: "ok", texto: "Sem erros" }];
    }),
  );
}
