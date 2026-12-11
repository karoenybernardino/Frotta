// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LAYOUT_2026 } from "./layout-2026.ts";
import type { CodigoTabela } from "./tipos.ts";

const linhas = readFileSync("docs/dados/sim-layout-2026.csv", "utf8").trim().split(/\r?\n/).slice(1);

describe("LAYOUT_2026", () => {
  it("bate campo a campo com docs/dados/sim-layout-2026.csv", () => {
    expect(linhas.length).toBe(111);
    for (const linha of linhas) {
      const [tabela, n, nome, tipo, modo, tamanho, decimais, dominio, vazio, req] = linha.split(",");
      const campo = LAYOUT_2026.tabelas[tabela as CodigoTabela].campos[Number(n) - 1];
      expect(campo, `${tabela} campo ${n}`).toEqual({
        nome,
        tipo,
        tamanho: { modo, n: Number(tamanho) },
        decimais: Number(decimais),
        ...(dominio ? { dominio: dominio.split("|") } : {}),
        vazioPermitido: vazio === "s",
        requerimento: req === "s",
      });
    }
  });

  it("tem a contagem de campos e os prefixos do manual", () => {
    const esperado = { "989": [22, "VM"], "990": [15, "VL"], "991": [12, "VC"], "992": [10, "DV"], "993": [11, "BV"], "994": [21, "CV"], "995": [20, "CM"] } as const;
    expect(LAYOUT_2026.exercicio).toBe(2026);
    for (const [codigo, [qtd, prefixo]] of Object.entries(esperado)) {
      const tabela = LAYOUT_2026.tabelas[codigo as CodigoTabela];
      expect(tabela.codigo).toBe(codigo);
      expect(tabela.campos.length).toBe(qtd);
      expect(tabela.prefixo).toBe(prefixo);
    }
  });
});
