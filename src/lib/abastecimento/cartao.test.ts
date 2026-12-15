import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lerCsv } from "@/lib/frota/planilha";
import { arredondar, dataIso, ehErro, normalizarLinha, NOME_PADRAO, numero, sugerirMapa, validarMapa } from "./cartao";

const csv = lerCsv(readFileSync("src/lib/abastecimento/__fixtures__/cartao-ficticio.csv", "utf-8"));
const cab = csv[0]!;
const linha = (i: number) => Object.fromEntries(cab.map((h, k) => [h, csv[i]![k] ?? ""]));

describe("mapa de colunas", () => {
  it("sugere pelo cabeçalho e valida", () => {
    const m = sugerirMapa(cab);
    expect(m).toMatchObject({ data: "Data", placa: "Placa", odometro: "Hodometro", combustivel: "Produto", quantidade: "Litros", preco: "Valor Unitario", total: "Valor Total", cpf: "CPF Condutor", nome: "Condutor" });
    expect(validarMapa(m, cab)).toBeNull();
  });
  it("recusa campo faltando, coluna repetida e coluna que não existe", () => {
    const m = sugerirMapa(cab);
    expect(validarMapa({ ...m, placa: undefined }, cab)).toContain("Placa");
    expect(validarMapa({ ...m, hora: "Data" }, cab)).toContain("dois");
    expect(validarMapa({ ...m, placa: "Xis" }, cab)).toContain("não existe");
  });
});

describe("números e datas", () => {
  it("lê decimal brasileiro e com ponto", () => {
    expect(numero("1.234,56")).toBe("1234.56");
    expect(numero("40.123")).toBe("40.123");
    expect(numero("R$ 5,99")).toBe("5.99");
    expect(numero("abc")).toBeNull();
  });
  it("arredonda na metade para cima", () => {
    expect(arredondar("5.994", 2)).toBe("5.99");
    expect(arredondar("5.995", 2)).toBe("6.00");
    expect(arredondar("40", 3)).toBe("40.000");
  });
  it("lê data brasileira e ISO, recusa data que não existe", () => {
    expect(dataIso("05/03/2026")).toBe("2026-03-05");
    expect(dataIso("2026-03-05 08:15:00")).toBe("2026-03-05");
    expect(dataIso("31/02/2026")).toBeNull();
  });
});

describe("linha", () => {
  it("normaliza a linha boa", () => {
    expect(normalizarLinha(linha(1), sugerirMapa(cab), 2)).toEqual({
      linha: 2, placa: "ABC1D23", data: "2026-03-05", hora: "08:15", odometro: 1000, combustivel: "D", quantidade: 40, preco: 5.99,
      total: 239.6, cpf: "52998224725", nome: "Servidor Fictício",
    });
  });
  it("completa o nome, tira a pontuação do CPF e aceita preço de 3 casas", () => {
    const r = normalizarLinha(linha(2), sugerirMapa(cab), 3);
    expect(ehErro(r)).toBe(false);
    expect(r).toMatchObject({ nome: NOME_PADRAO, cpf: "52998224725", preco: 5.99, quantidade: 50.5, total: 302.7 });
  });
  it("recusa com o motivo", () => {
    const m = sugerirMapa(cab);
    const base = linha(1);
    const motivo = (c: Record<string, string>) => {
      const r = normalizarLinha({ ...base, ...c }, m, 2);
      return ehErro(r) ? r.motivo : "";
    };
    expect(motivo({ Placa: "12" })).toContain("Placa");
    expect(motivo({ "CPF Condutor": "11111111111" })).toContain("CPF");
    expect(motivo({ Produto: "água" })).toContain("Combustível");
    expect(motivo({ Hodometro: "10,5" })).toContain("Hodômetro");
    expect(motivo({ "Valor Total": "239,00" })).toContain("não bate");
    expect(motivo({ "Valor Total": "239,60" })).toBe("");
  });
});
