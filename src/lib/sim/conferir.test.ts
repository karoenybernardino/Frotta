// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { conferirArquivo } from "./conferir.ts";
import { LAYOUT_2026 } from "./layout-2026.ts";
import type { CodigoTabela } from "./tipos.ts";

const TABELAS = Object.keys(LAYOUT_2026.tabelas) as CodigoTabela[];
const nome = (t: CodigoTabela) => `${LAYOUT_2026.tabelas[t].prefixo}202601.VCL`;
const golden = (t: CodigoTabela) => readFileSync(`src/lib/sim/__golden__/${nome(t)}`, "latin1");
const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const conferir = (t: CodigoTabela, texto: string, arquivo = nome(t)) =>
  conferirArquivo(arquivo, bytes(texto), "202601", LAYOUT_2026).map((e) => e.codigo);

/** Troca a primeira ocorrência e falha se ela não existir, para o teste não passar à toa. */
function trocar(texto: string, de: string, para: string): string {
  if (!texto.includes(de)) throw new Error(`"${de}" não está no arquivo de referência`);
  return texto.replace(de, para);
}

const cv = golden("994");

describe("conferirArquivo", () => {
  it.each(TABELAS)("arquivo de referência da %s passa sem erro", (t) => {
    expect(conferir(t, golden(t))).toEqual([]);
  });

  it.each([
    ["nome em minúsculas", () => conferir("994", cv, "cv202601.vcl"), "NOME"],
    ["nome de outro mês", () => conferir("994", cv, "CV202602.VCL"), "NOME"],
    ["byte fora do ASCII", () => conferir("994", trocar(cv, "POSTO", "POST\xE7")), "NAO_ASCII"],
    ["LF sozinho", () => conferir("994", trocar(cv, "\r\n", "\n")), "FIM_LINHA"],
    ["última linha sem CRLF", () => conferir("994", cv.slice(0, -2)), "FIM_LINHA"],
    ["vírgula a mais fora de aspas", () => conferir("994", trocar(cv, ",45210,", ",45210,,")), "QTD_CAMPOS"],
    ["decimal com vírgula", () => conferir("994", trocar(cv, "50.000", "50,000")), "QTD_CAMPOS"],
    ["texto sem aspas", () => conferir("994", trocar(cv, '"D"', "D")), "ASPAS"],
    ["número com aspas", () => conferir("994", trocar(cv, ",45210,", ',"45210",')), "ASPAS"],
    ["aspas sem fechar", () => conferir("994", trocar(cv, '"POSTO EXEMPLO"', '"POSTO EXEMPLO')), "ASPAS"],
    ["ano com 3 dígitos", () => conferir("989", trocar(golden("989"), ",2022,", ",202,")), "TAMANHO"],
    ["texto maior que o máximo", () => conferir("994", trocar(cv, "POSTO EXEMPLO", "P".repeat(61))), "TAMANHO"],
    ["letra em campo numérico", () => conferir("994", trocar(cv, "45210", "4521X")), "TIPO"],
    ["casas decimais a menos", () => conferir("994", trocar(cv, "50.000", "50.0")), "DECIMAIS"],
    ["data que não existe", () => conferir("994", trocar(cv, "20260112", "20260230")), "DATA"],
    ["referência de outro mês", () => conferir("994", trocar(cv, "202601\r\n", "202602\r\n")), "REFERENCIA"],
    ["valor fora da lista", () => conferir("994", trocar(cv, '"D"', '"X"')), "DOMINIO"],
    ["quantidade zero", () => conferir("994", trocar(cv, "50.000", "0.000")), "VAZIO"],
    ["texto obrigatório vazio", () => conferir("994", trocar(cv, '"POSTO EXEMPLO"', '""')), "VAZIO"],
    ["arquivo sem nenhum byte", () => conferir("994", ""), "ARQUIVO_VAZIO"],
  ])("%s dá erro", (_, rodar, codigo) => {
    expect(rodar()).toContain(codigo);
  });

  it("vírgula dentro de aspas não é separador", () => {
    expect(conferir("994", trocar(cv, "POSTO EXEMPLO", "POSTO, EXEMPLO"))).toEqual([]);
  });

  it("finalidade 0 é valor real", () => {
    expect(conferir("992", trocar(golden("992"), ",3,202601", ",0,202601"))).toEqual([]);
  });

  it("erro aponta tabela, linha e campo, sem repetir o valor", () => {
    const [erro] = conferirArquivo("CV202601.VCL", bytes(trocar(cv, "45210", "4521X")), "202601", LAYOUT_2026);
    expect(erro).toMatchObject({ codigo: "TIPO", tabela: "994", linha: 1, campo: "odometro" });
    expect(erro?.mensagem).not.toContain("4521X");
  });

  it("nome de tabela desconhecida não quebra", () => {
    expect(conferirArquivo("XX202601.VCL", bytes(cv), "202601", LAYOUT_2026)).toMatchObject([{ codigo: "NOME" }]);
  });
});
