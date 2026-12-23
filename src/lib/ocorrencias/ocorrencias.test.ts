import { describe, expect, it } from "vitest";
import { codigoSinistro, esquemaDespesa, esquemaMulta, inservivel, situacaoPrazo } from "./ocorrencias";

describe("multas, sinistros e despesas", () => {
  it("reparo sem seguro só é inservível acima de 40% do valor", () => {
    expect(inservivel(4001, 10000, false)).toBe(true);
    expect(inservivel(4000, 10000, false)).toBe(false);
    expect(inservivel(9000, 10000, true)).toBe(false);
    expect(inservivel(9000, null, false)).toBe(false);
  });
  it("prazo diz o que falta", () => {
    expect(situacaoPrazo(-1)).toEqual({ nivel: "erro", rotulo: "Venceu há 1 dia" });
    expect(situacaoPrazo(12)).toEqual({ nivel: "aviso", rotulo: "Vence em 12 dias" });
    expect(situacaoPrazo(31).nivel).toBe("ok");
  });
  it("código do sinistro e valores em reais", () => {
    expect(codigoSinistro({ ano: 2026, numero: 4 })).toBe("SIN-2026-004");
    const id = "11111111-1111-4111-8111-111111111111";
    const d = esquemaDespesa.parse({ veiculo: id, tipo: "lavagem", data: "2026-12-01", valor: "1.045,50", comprovante: "REC 1" });
    expect(d.valor).toBe("1045.50");
    expect(esquemaMulta.safeParse({ veiculo: id }).success).toBe(false);
  });
});
