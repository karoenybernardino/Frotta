import { describe, expect, it } from "vitest";
import { antieconomico, custoPorKm, naFrota, ocioso, somaTotal, total, type LinhaCusto } from "./gestao";

const base: LinhaCusto = {
  veiculo_id: "v", placa: "ABC1D23", marca: "Marca", modelo: "Modelo", secretaria: "Saúde", situacao: "1", vinculacao: "P",
  combustivel: 0.1, manutencao: 0.2, locacao: 0, km: 100, ultimo_uso: "2026-03-01", manutencao_ano: 0, valor_mercado: 10_000, despesas: 0,
};

describe("painéis: custo e candidatos", () => {
  it("soma em centavos e divide pelo km", () => {
    expect(total(base)).toBe(0.3);
    expect(somaTotal([base, base, base])).toBe(0.9);
    expect(custoPorKm({ ...base, combustivel: 200, manutencao: 0 })).toBe(2);
    expect(custoPorKm({ ...base, km: 0 })).toBeNull();
  });
  it("ocioso só depois de 30 dias, ou pela situação", () => {
    expect(ocioso(base, "2026-03-31")).toBe(false);
    expect(ocioso(base, "2026-04-01")).toBe(true);
    expect(ocioso({ ...base, situacao: "3" }, "2026-03-01")).toBe(true);
    expect(ocioso({ ...base, situacao: "5" }, "2027-03-01")).toBe(false);
  });
  it("antieconômico a partir de 30% do valor de mercado", () => {
    expect(antieconomico({ ...base, manutencao_ano: 2999.99 })).toBe(false);
    expect(antieconomico({ ...base, manutencao_ano: 3000 })).toBe(true);
    expect(antieconomico({ ...base, manutencao_ano: 3000, valor_mercado: null, despesas: 0 })).toBe(false);
  });
  it("cedido, sucata, alienado e devolvido saem da frota", () => {
    expect([null, "1", "3"].map((situacao) => naFrota({ situacao }))).toEqual([true, true, true]);
    expect(["2", "4", "5", "6", "7"].map((situacao) => naFrota({ situacao }))).toEqual([false, false, false, false, false]);
  });
});
