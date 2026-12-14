import { describe, expect, it } from "vitest";
import { esquemaContrato, esquemaFornecedor, lerPrecos, lerRegras, REGRAS, situacaoVigencia } from "./apoio";
import { decimal } from "./comum";

const ID = "00000000-0000-0000-0000-000000000001";

describe("cadastros de apoio", () => {
  it("confere o documento pelo tipo", () => {
    const base = { tipo: "posto", nome: "Posto Fictício", documento: "00.000.000/0001-91" };
    expect(esquemaFornecedor.safeParse({ ...base, tipo_doc: "1" }).data?.documento).toBe("00000000000191");
    expect(esquemaFornecedor.safeParse({ ...base, tipo_doc: "2" }).success).toBe(false);
  });

  it("recusa vigência invertida", () => {
    const contrato = { fornecedor_id: ID, numero: "1", inicio: "2026-02-01" };
    expect(esquemaContrato.safeParse({ ...contrato, fim: "2026-02-01" }).success).toBe(true);
    expect(esquemaContrato.safeParse({ ...contrato, fim: "2026-01-31" }).success).toBe(false);
  });

  it("lê dinheiro em português sem perder casas", () => {
    expect(decimal(2, "x").parse("9.800,00")).toBe("9800.00");
    expect(lerPrecos({ preco_D: "6,129", preco_G: "" })).toEqual({ precos: { D: "6.129" } });
    expect(lerPrecos({ preco_D: "6,1299" })).toHaveProperty("erro", expect.stringContaining("Diesel"));
  });

  it("vigência: 60 dias é o limite do aviso", () => {
    expect(situacaoVigencia("2026-03-02", "2026-01-01").nivel).toBe("aviso");
    expect(situacaoVigencia("2026-03-03", "2026-01-01").nivel).toBe("ok");
    expect(situacaoVigencia("2025-12-31", "2026-01-01")).toEqual({ nivel: "erro", texto: "Vencido há 1 dia" });
  });

  it("guarda só a regra alterada", () => {
    const padrao = Object.fromEntries(Object.entries(REGRAS).map(([k, r]) => [k, r[2]]));
    expect(lerRegras(padrao)).toEqual({ limites: {} });
    expect(lerRegras({ ...padrao, cnh_meses: "2" })).toEqual({ limites: { cnh_meses: "2" } });
    expect(lerRegras({ ...padrao, cnh_meses: "0" })).toHaveProperty("erro", expect.stringContaining("CNH"));
  });
});
