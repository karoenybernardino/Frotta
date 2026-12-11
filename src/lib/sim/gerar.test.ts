// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { conferirArquivo } from "./conferir.ts";
import { gerarArquivo } from "./gerar.ts";
import { LAYOUT_2026 } from "./layout-2026.ts";
import type { CodigoTabela, Registro } from "./tipos.ts";

const PASTA = "src/lib/sim";
const TABELAS = Object.keys(LAYOUT_2026.tabelas) as CodigoTabela[];
const fixture = (t: CodigoTabela): Registro[] => JSON.parse(readFileSync(`${PASTA}/__fixtures__/${t}.json`, "utf8"));
const golden = (t: CodigoTabela) => new Uint8Array(readFileSync(`${PASTA}/__golden__/${LAYOUT_2026.tabelas[t].prefixo}202601.VCL`));
const texto = (b: Uint8Array) => new TextDecoder().decode(b);

describe("gerarArquivo", () => {
  it("a linha de exemplo da 994 no manual sai igual, com CRLF", () => {
    const { nome, bytes, erros } = gerarArquivo("994", fixture("994").slice(0, 1), "202601", LAYOUT_2026);
    expect(erros).toEqual([]);
    expect(nome).toBe("CV202601.VCL");
    expect(texto(bytes)).toBe(
      '"994","152",202600,"01","0102",20260105,"12345678901",20260112,45210,"D",1,50.000,6.12,306.00,1,"1","12345678000199","POSTO EXEMPLO","12345678901","JOSE DA SILVA",202601\r\n',
    );
  });

  it.each(TABELAS)("tabela %s sai idêntica ao arquivo de referência, byte a byte, só ASCII", (t) => {
    const { nome, bytes, erros } = gerarArquivo(t, fixture(t), "202601", LAYOUT_2026);
    expect(erros).toEqual([]);
    expect(nome).toBe(`${LAYOUT_2026.tabelas[t].prefixo}202601.VCL`);
    expect(texto(bytes)).toBe(texto(golden(t)));
    expect(bytes.every((b) => b === 13 || b === 10 || (b >= 32 && b <= 126))).toBe(true);
  });

  it("campo faltando: erro com linha e campo, e nenhum byte", () => {
    const [primeiro] = fixture("994");
    const { renavam: _, ...semRenavam } = primeiro!;
    const { bytes, erros } = gerarArquivo("994", [semRenavam], "202601", LAYOUT_2026);
    expect(bytes.length).toBe(0);
    expect(erros).toMatchObject([{ codigo: "VAZIO", tabela: "994", linha: 1, campo: "renavam" }]);
  });

  it("referência diferente do mês do arquivo é erro", () => {
    const registros = fixture("992").map((r) => ({ ...r, referencia: "202602" }));
    const { bytes, erros } = gerarArquivo("992", registros, "202601", LAYOUT_2026);
    expect(bytes.length).toBe(0);
    expect(erros.map((e) => [e.codigo, e.linha])).toEqual([
      ["REFERENCIA", 1],
      ["REFERENCIA", 2],
      ["REFERENCIA", 3],
    ]);
  });

  it.each(TABELAS)("saída da %s com textos hostis passa no conferidor independente", (t) => {
    const hostil = 'Olá, "mundo"\r\nçº – 😀, fim';
    const textosLivres = LAYOUT_2026.tabelas[t].campos.filter((c) => c.tipo === "C" && c.tamanho.modo === "max" && c.tamanho.n >= 30);
    const registros = fixture(t).map((r) => ({ ...r, ...Object.fromEntries(textosLivres.map((c) => [c.nome, hostil])) }));
    const { nome, bytes, erros } = gerarArquivo(t, registros, "202601", LAYOUT_2026);
    expect(erros).toEqual([]);
    expect(conferirArquivo(nome, bytes, "202601", LAYOUT_2026)).toEqual([]);
  });

  it("arquivo grande (6.000 linhas) passa no conferidor", () => {
    const registros = Array.from({ length: 6000 }, () => fixture("994")[0]!);
    const { nome, bytes } = gerarArquivo("994", registros, "202601", LAYOUT_2026);
    expect(bytes.length).toBeGreaterThan(1_000_000);
    expect(conferirArquivo(nome, bytes, "202601", LAYOUT_2026)).toEqual([]);
  });

  it("lista vazia: sem bytes e sem erro", () => {
    expect(gerarArquivo("995", [], "202601", LAYOUT_2026)).toEqual({ nome: "CM202601.VCL", bytes: new Uint8Array(), erros: [] });
  });
});
