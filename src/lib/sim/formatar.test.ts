// @vitest-environment node
import { describe, expect, it } from "vitest";
import { arredondar, formatarCampo, limparTexto } from "./formatar.ts";
import { LAYOUT_2026 } from "./layout-2026.ts";
import type { Campo, CodigoTabela } from "./tipos.ts";

function campo(tabela: CodigoTabela, nome: string): Campo {
  const achado = LAYOUT_2026.tabelas[tabela].campos.find((c) => c.nome === nome);
  if (!achado) throw new Error(`campo ${nome} não existe na ${tabela}`);
  return achado;
}

const precoUnitario = campo("994", "preco_unitario");
const quantidade = campo("994", "quantidade");
const finalidade = campo("992", "finalidade");
const odometro = campo("994", "odometro");
const tombo = campo("989", "tombo");
const renavam = campo("989", "renavam");
const dataAbastecimento = campo("994", "data_abastecimento");
const referencia = campo("994", "referencia");
const exercicio = campo("994", "exercicio");
const nomeFornecedor = campo("994", "nome_fornecedor");
const combustivel = campo("994", "combustivel");
const situacao = campo("989", "situacao");
const anoFabricacao = campo("989", "ano_fabricacao");

describe("limparTexto", () => {
  it("tira acento, aspas, quebra de linha e o que não é ASCII", () => {
    expect(limparTexto("São João – nº 5 \"A\"\r\nçã")).toBe("Sao Joao - no 5 A ca");
    expect(limparTexto("a😀b")).toBe("ab");
    expect(limparTexto("  1ª   via\t—fim ")).toBe("1a via -fim");
    expect(limparTexto("“citação”, vírgula")).toBe("citacao, virgula");
  });
});

describe("arredondar", () => {
  it("arredonda meio para cima sem ponto flutuante", () => {
    expect(arredondar("6.589", 2)).toBe("6.59");
    expect(arredondar("6.585", 2)).toBe("6.59");
    expect(arredondar("6.584", 2)).toBe("6.58");
    expect(arredondar("50", 3)).toBe("50.000");
    expect(arredondar("0.005", 2)).toBe("0.01");
    expect(arredondar("9999999999.995", 2)).toBe("10000000000.00");
    expect(arredondar("45210.6", 0)).toBe("45211");
  });

  it("recusa o que não é número com ponto", () => {
    expect(() => arredondar("1e3", 2)).toThrow();
    expect(() => arredondar("1,5", 2)).toThrow();
    expect(() => arredondar("-1", 2)).toThrow();
    expect(() => arredondar("", 2)).toThrow();
    expect(() => arredondar("1.", 2)).toThrow();
  });
});

describe("formatarCampo", () => {
  it("aceita valores certos", () => {
    expect(formatarCampo(finalidade, "0")).toEqual({ ok: true, texto: "0" });
    expect(formatarCampo(odometro, "0")).toEqual({ ok: true, texto: "0" });
    expect(formatarCampo(renavam, "01234567899")).toEqual({ ok: true, texto: '"01234567899"' });
    expect(formatarCampo(tombo, "")).toEqual({ ok: true, texto: '""' });
    expect(formatarCampo(odometro, "45210")).toEqual({ ok: true, texto: "45210" });
    expect(formatarCampo(quantidade, "50.000")).toEqual({ ok: true, texto: "50.000" });
    expect(formatarCampo(exercicio, "202600")).toEqual({ ok: true, texto: "202600" });
    expect(formatarCampo(dataAbastecimento, "20280229")).toEqual({ ok: true, texto: "20280229" });
    expect(formatarCampo(nomeFornecedor, "Posto São José, Ltda")).toEqual({ ok: true, texto: '"Posto Sao Jose, Ltda"' });
  });

  it("recusa número fora do formato", () => {
    expect(formatarCampo(precoUnitario, "6.589")).toMatchObject({ ok: false, codigo: "NUMERO" });
    expect(formatarCampo(precoUnitario, "6.5")).toMatchObject({ ok: false, codigo: "NUMERO" });
    expect(formatarCampo(precoUnitario, "6,59")).toMatchObject({ ok: false, codigo: "NUMERO" });
    expect(formatarCampo(odometro, "045210")).toMatchObject({ ok: false, codigo: "NUMERO" });
    expect(formatarCampo(odometro, "-5")).toMatchObject({ ok: false, codigo: "NUMERO" });
  });

  it("zero só vale em finalidade, inclui_* e odômetro", () => {
    expect(formatarCampo(precoUnitario, "0")).toMatchObject({ ok: false, codigo: "VAZIO" });
    expect(formatarCampo(quantidade, "0.000")).toMatchObject({ ok: false, codigo: "VAZIO" });
    expect(formatarCampo(situacao, "")).toMatchObject({ ok: false, codigo: "VAZIO" });
    expect(formatarCampo(renavam, "")).toMatchObject({ ok: false, codigo: "VAZIO" });
    expect(formatarCampo(nomeFornecedor, "😀")).toMatchObject({ ok: false, codigo: "VAZIO" });
  });

  it("recusa tamanho errado, medido depois de limpar", () => {
    expect(formatarCampo(tombo, "123")).toMatchObject({ ok: false, codigo: "TAMANHO" });
    expect(formatarCampo(nomeFornecedor, "A".repeat(61))).toMatchObject({ ok: false, codigo: "TAMANHO" });
    expect(formatarCampo(nomeFornecedor, "Á".repeat(60))).toEqual({ ok: true, texto: `"${"A".repeat(60)}"` });
    expect(formatarCampo(odometro, "1000000")).toMatchObject({ ok: false, codigo: "TAMANHO" });
    expect(formatarCampo(anoFabricacao, "202")).toMatchObject({ ok: false, codigo: "TAMANHO" });
    expect(formatarCampo(precoUnitario, "12345678901.00")).toMatchObject({ ok: false, codigo: "TAMANHO" });
  });

  it("recusa data impossível e valor fora da lista", () => {
    expect(formatarCampo(dataAbastecimento, "20260230")).toMatchObject({ ok: false, codigo: "DATA" });
    expect(formatarCampo(dataAbastecimento, "20270229")).toMatchObject({ ok: false, codigo: "DATA" });
    expect(formatarCampo(referencia, "202613")).toMatchObject({ ok: false, codigo: "DATA" });
    expect(formatarCampo(referencia, "202600")).toMatchObject({ ok: false, codigo: "DATA" });
    expect(formatarCampo(combustivel, "X")).toMatchObject({ ok: false, codigo: "DOMINIO" });
    expect(formatarCampo(situacao, "8")).toMatchObject({ ok: false, codigo: "DOMINIO" });
  });

  it("mensagem diz o campo e não repete o valor", () => {
    const r = formatarCampo(renavam, "123");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.mensagem).toContain("renavam");
      expect(r.mensagem).not.toContain("123");
    }
  });
});
