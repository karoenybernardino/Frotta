// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { conferirFrota, type FrotaSim } from "@/lib/sim/frota";
import { conferirPlanilha, decodificar, lerCsv } from "./planilha";

const arquivo = new Uint8Array(readFileSync(new URL("./__fixtures__/frota-ficticia.csv", import.meta.url)));
const tabela = lerCsv(decodificar(arquivo));

// O que o banco faz com os itens, em memória.
function frotaDe({ itens }: ReturnType<typeof conferirPlanilha>): FrotaSim {
  const comId = itens.map((i) => ({ ...i, id: `v${i.linha}` }));
  return {
    municipio: "002",
    veiculos: comId.map((i) => ({ ...i.veiculo, id: i.id })),
    destinacoes: comId.flatMap((i) =>
      i.destinacao
        ? [{ ...i.destinacao, id: `d${i.linha}`, veiculo_id: i.id, data_inclusao: i.destinacao.data, odometro: i.veiculo.odometro, referencia: 202603, ja_no_sim: false }]
        : [],
    ),
    baixas: [],
    locacoes: comId.flatMap((i) => (i.locacao ? [{ ...i.locacao, veiculo_id: i.id }] : [])),
    cessoes: comId.flatMap((i) => (i.cessao ? [{ ...i.cessao, veiculo_id: i.id }] : [])),
  };
}

describe("importação por planilha", () => {
  const lida = conferirPlanilha(tabela, 2026);

  it("a frota fictícia gera 989 a 992 sem erro, e com uma baixa, a 993", () => {
    expect(lida.erros).toEqual([]);
    const frota = frotaDe(lida);
    const r = conferirFrota(frota, "202603", "P");
    expect(r.erros).toEqual([]);
    expect(r.resumo.map((x) => [x.tabela, x.registros])).toEqual([["989", 3], ["990", 1], ["991", 1], ["992", 3]]);

    const comBaixa = { ...frota, baixas: [{ destinacao_id: "d2", veiculo_id: "v2", data: "2026-03-20", motivo: "5", odometro: 90, ja_no_sim: false }] };
    const s = conferirFrota(comBaixa, "202603", "P");
    expect(s.erros).toEqual([]);
    expect(s.resumo.map((x) => x.tabela)).toContain("993");
  });

  it("diz a linha e a coluna do erro e não deixa passar RENAVAM repetido", () => {
    const [cabecalho, primeira] = tabela as [string[], string[]];
    const ruim = [...primeira];
    ruim[cabecalho.indexOf("chassi")] = "123";
    expect(conferirPlanilha([cabecalho, ruim], 2026).erros[0]).toContain("Linha 2, chassi");
    expect(conferirPlanilha([cabecalho, primeira, primeira], 2026).erros).toEqual(["Linha 3: o RENAVAM é o mesmo da linha 2."]);
    expect(conferirPlanilha([["placa"]], 2026).erros[0]).toContain("Faltam colunas");
  });

  it("lê aspas, vírgula e Windows-1252", () => {
    expect(lerCsv('a,b\n"x, ""y""",2\n')).toEqual([["a", "b"], ['x, "y"', "2"]]);
    expect(decodificar(new Uint8Array([0x4f, 0x6e, 0xf4]))).toBe("Onô");
  });
});
