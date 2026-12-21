import { describe, expect, it } from "vitest";
import { esquemaVeiculo } from "./veiculo";

const CRLV = {
  renavam: "01234567890", placa: "abc-1d23", chassi: "9bwzzz377vt004251", marca: "Fiat", modelo: "Ducato", cor: "Branca",
  ano_fabricacao: "2024", ano_modelo: "2025", combustivel: "D", tipo_veiculo: "C", tipo_doc_proprietario: "1",
  doc_proprietario: "00.000.000/0001-91", nome_proprietario: "Município Fictício", cidade_emplacamento: "Cidade",
  uf_emplacamento: "ce", vinculacao: "P", medidor: "km", odometro: "10", data_entrada: "2026-03-02",
};
const erros = (extra: object) => esquemaVeiculo.safeParse({ ...CRLV, ...extra }).error?.issues.map((i) => i.path[0]) ?? [];

describe("cadastro do veículo", () => {
  it("normaliza placa, chassi e documento", () => {
    expect(esquemaVeiculo.parse(CRLV)).toMatchObject({
      placa: "ABC1D23", chassi: "9BWZZZ377VT004251", doc_proprietario: "00000000000191", uf_emplacamento: "CE",
      horimetro: null, lugares: null, valor_aquisicao: null, valor_mercado: null, adesivado: false, odometro: 10,
    });
  });

  it("aplica os limites do SIM", () => {
    expect(erros({ renavam: "123" })).toEqual(["renavam"]);
    expect(erros({ chassi: "9BWZZZ377VT00425O" })).toEqual(["chassi"]);
    expect(erros({ ano_modelo: "2026" })).toEqual(["ano_modelo"]);
    expect(erros({ odometro: "1000000" })).toEqual(["odometro"]);
    expect(erros({ tipo_doc_proprietario: "2" })).toEqual(["doc_proprietario"]);
  });

  it("máquina sem RENAVAM dispensa o CRLV", () => {
    expect(erros({ renavam: "", placa: "", chassi: "", cor: "", doc_proprietario: "", nome_proprietario: "", cidade_emplacamento: "", uf_emplacamento: "" })).toEqual([]);
  });
});
