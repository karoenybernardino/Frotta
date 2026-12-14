// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { Estado, Lote } from "./cruzar.ts";
import { gerarArquivo } from "./gerar.ts";
import { LAYOUT_2026 } from "./layout-2026.ts";
import { montarPacote } from "./pacote.ts";
import type { CodigoTabela, Registro } from "./tipos.ts";

const fixture = (t: CodigoTabela): Registro[] => JSON.parse(readFileSync(`src/lib/sim/__fixtures__/${t}.json`, "utf8"));

// Um veículo próprio (RENAVAM 01234567890), sua destinação, dois abastecimentos e uma OS: lote coerente.
const lote: Lote = {
  "989": fixture("989").slice(0, 1),
  "992": fixture("992").slice(0, 1),
  "994": fixture("994").slice(1),
  "995": fixture("995").slice(0, 1),
};
const estado: Estado = { veiculos: [], destinacoes: [], ultimoOdometro: {}, trocasDePainel: [], contratos990: [], termos991: [] };
const contabilidade = { modo: "contabilidade", municipio: "152", tipo: "P", unidade: "AAAAA" } as const;
const montar = (o: Partial<Parameters<typeof montarPacote>[0]> = {}) =>
  montarPacote({ lote, estado, anoMes: "202601", layout: LAYOUT_2026, entrega: contabilidade, ...o });

describe("montarPacote", () => {
  it("lote coerente vira um .zip com um .VCL por tabela que tem registro", () => {
    const { nome, zip, erros, resumo } = montar();
    expect(erros).toEqual([]);
    expect(nome).toBe("frotta-152-P-202601.zip");
    const arquivos = unzipSync(zip);
    expect(Object.keys(arquivos).sort()).toEqual(["CM202601.VCL", "CV202601.VCL", "DV202601.VCL", "VM202601.VCL"]);
    for (const [tabela, registros] of Object.entries(lote) as [CodigoTabela, Registro[]][]) {
      const esperado = gerarArquivo(tabela, registros, "202601", LAYOUT_2026);
      expect(arquivos[esperado.nome]).toEqual(esperado.bytes);
      expect(resumo).toContainEqual({
        tabela,
        registros: registros.length,
        sha256: createHash("sha256").update(esperado.bytes).digest("hex"),
      });
    }
  });

  it("modo remessa usa o nome oficial do SIM", () => {
    const vazio = { lote: {}, anoMes: "202604" };
    expect(montar({ ...vazio, entrega: { modo: "remessa", municipio: "002", tipo: "C", unidade: "0101" } }).nome).toBe("002202604C0101.zip");
    expect(montar({ ...vazio, anoMes: "202605", entrega: { modo: "remessa", municipio: "057", tipo: "P", unidade: "AAAAA" } }).nome).toBe(
      "057202605PAAAAA.zip",
    );
  });

  it("com qualquer erro o zip sai vazio", () => {
    const quebrado = { ...lote, "994": [{ ...fixture("994")[1]!, odometro: "abc" }] };
    const r = montar({ lote: quebrado });
    expect(r.erros.length).toBeGreaterThan(0);
    expect(r.zip.length).toBe(0);

    const incoerente = montar({ lote: { ...lote, "989": [] } });
    expect(incoerente.erros.map((e) => e.codigo)).toContain("VEICULO_INEXISTENTE");
    expect(incoerente.zip.length).toBe(0);
  });

  it("entrega com código fora do padrão é erro, não vira nome de arquivo", () => {
    const r = montar({ entrega: { ...contabilidade, municipio: "../1" } });
    expect(r.erros.map((e) => e.codigo)).toEqual(["ENTREGA"]);
    expect(r.zip.length).toBe(0);
  });
});
