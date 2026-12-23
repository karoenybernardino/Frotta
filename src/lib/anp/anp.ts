// Preço pago × ANP (T47) e a carga do levantamento semanal. Sem banco.

/** Margem sobre a referência antes de virar alerta (docs/requisitos.md). shortcut: fixa; tornar configurável se um município pedir. */
export const MARGEM = { municipio: 0.1, estado: 0.15 } as const;

export type LinhaPreco = {
  semana: string; fornecedor_id: string; posto: string; combustivel: string;
  litros: number; preco: number; anp: number | null; nivel: keyof typeof MARGEM | null; ultimo: string;
};

export function comparar(l: Pick<LinhaPreco, "preco" | "anp" | "nivel">) {
  if (l.anp === null || l.nivel === null) return { diferenca: null, acima: false, nivel: "neutro", texto: "Sem referência" } as const;
  const diferenca = Number(l.preco) / Number(l.anp) - 1;
  const acima = diferenca > MARGEM[l.nivel];
  return { diferenca, acima, nivel: acima ? "erro" : "ok", texto: acima ? "Acima da margem" : "Normal" } as const;
}

export const porcento = (v: number) => `${v > 0 ? "+" : ""}${(v * 100).toFixed(1).replace(".", ",")}%`;

const COLUNAS = "data_inicial;data_final;nivel;municipio;produto;postos_pesquisados;preco_medio;preco_minimo;preco_maximo";

/** O CSV de docs/dados. Devolve as linhas (sem GLP, que a frota não usa) ou a mensagem de erro. */
export function lerCsvAnp(texto: string): { linhas: Record<string, string>[] } | { erro: string } {
  const [cabecalho, ...resto] = texto.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (cabecalho?.trim() !== COLUNAS) return { erro: `A primeira linha precisa ser: ${COLUNAS}` };
  const linhas: Record<string, string>[] = [];
  for (const [i, l] of resto.entries()) {
    const c = l.split(";").map((v) => v.trim());
    const [data_inicial = "", data_final = "", nivel = "", municipio = "", produto = "", , preco_medio = "", , preco_maximo = ""] = c;
    const ok = c.length === 9 && /^\d{4}-\d{2}-\d{2}$/.test(data_inicial) && /^\d{4}-\d{2}-\d{2}$/.test(data_final) &&
      (nivel === "estado" || nivel === "municipio") && /^[A-Z ']{3,60}$/.test(municipio) && /^[A-Z0-9 ]{3,40}$/.test(produto) &&
      Number(preco_medio) > 0 && Number(preco_maximo) > 0;
    if (!ok) return { erro: `Linha ${i + 2} fora do formato.` };
    if (produto !== "GLP") linhas.push({ data_inicial, data_final, nivel, municipio, produto, preco_medio, preco_maximo });
  }
  return linhas.length ? { linhas } : { erro: "O arquivo não tem preços." };
}
