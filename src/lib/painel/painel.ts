// Números do Início e do relatório de abastecimento. Sem banco.
import { MESES } from "@/lib/fechamento/fechamento";
import { somarValores } from "@/lib/manutencao/ordem";

export type LinhaConsumo = {
  veiculo_id: string;
  referencia: number;
  abastecimentos: number;
  litros: string;
  valor: string;
  km_inicial: number;
  km_final: number;
  litros_rodados: string;
};

const valido = (l: LinhaConsumo) => l.abastecimentos >= 2 && Number(l.litros_rodados) > 0 && l.km_final > l.km_inicial;

/** km/l do veículo no mês; sem dado suficiente, null (nunca zero). */
export const kmPorLitro = (l: LinhaConsumo) => (valido(l) ? (l.km_final - l.km_inicial) / Number(l.litros_rodados) : null);

/** Média da frota: soma dos km ÷ soma dos litros, só com os veículos que têm dado. */
export function mediaFrota(linhas: LinhaConsumo[]): number | null {
  const bons = linhas.filter(valido);
  const litros = bons.reduce((s, l) => s + Number(l.litros_rodados), 0);
  return litros > 0 ? bons.reduce((s, l) => s + (l.km_final - l.km_inicial), 0) / litros : null;
}

/** 218440.5 -> "218.441" (sem casas); para os números grandes do Início. */
export const reaisInteiros = (v: string) => Math.round(Number(v)).toLocaleString("pt-BR");
export const decimal1 = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const decimal2 = (v: string | number) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Variação em % do mês sobre o anterior; sem mês anterior com gasto, null. */
export const variacao = (atual: string, anterior: string) => (Number(anterior) > 0 ? ((Number(atual) - Number(anterior)) / Number(anterior)) * 100 : null);

export const soma = (valores: string[]) => somarValores(valores);

/** AAAAMM seis meses até `fim`, do mais antigo ao mais novo. */
export function ultimosMeses(fim: string, n = 6): string[] {
  let ano = Number(fim.slice(0, 4));
  let mes = Number(fim.slice(4, 6));
  const lista: string[] = [];
  for (let i = 0; i < n; i++) {
    lista.unshift(`${ano}${String(mes).padStart(2, "0")}`);
    mes -= 1;
    if (mes === 0) {
      mes = 12;
      ano -= 1;
    }
  }
  return lista;
}

/** Colunas do gráfico: gasto em milhares de reais por mês, com o nome curto do mês. */
export function colunas(gastos: { referencia: number; valor: string }[], fim: string) {
  return ultimosMeses(fim).map((ref) => {
    const total = soma(gastos.filter((g) => String(g.referencia) === ref).map((g) => g.valor));
    return { ref, nome: MESES[Number(ref.slice(4)) - 1]!.slice(0, 3), milhares: Math.round(Number(total) / 1000) };
  });
}

/** As três secretarias que mais gastam e o resto junto; `largura` é a % da maior. */
export function porSecretaria(linhas: { secretaria: string; valor: string }[]) {
  const grupos = [...Map.groupBy(linhas, (l) => l.secretaria || "Sem secretaria")].map(([nome, ls]) => ({ nome, total: Number(soma(ls.map((l) => l.valor))) }));
  grupos.sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
  const topo = grupos.slice(0, 3);
  const resto = grupos.slice(3).reduce((s, g) => s + g.total, 0);
  if (resto > 0) topo.push({ nome: "Demais secretarias", total: resto });
  const maior = Math.max(...topo.map((g) => g.total), 0);
  return topo.map((g) => ({ ...g, largura: maior > 0 ? Math.round((g.total / maior) * 100) : 0 }));
}
