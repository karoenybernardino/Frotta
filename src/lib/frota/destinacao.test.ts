import { describe, expect, it } from "vitest";
import { lerVirada, motivosDe } from "./destinacao";

describe("destinação e baixa", () => {
  it("cada vínculo só vê os seus motivos", () => {
    expect(motivosDe("P").map(([m]) => m)).toEqual(["2", "3", "5", "6"]);
    expect(motivosDe("L").map(([m]) => m)).toEqual(["1", "2", "3"]);
    expect(motivosDe("C").map(([m]) => m)).toEqual(["2", "3", "4"]);
  });

  it("a virada exige todos os hodômetros", () => {
    expect(lerVirada({ km_a: "10", outro: "x" })).toEqual({ itens: [{ destinacao_id: "a", odometro: 10 }] });
    expect(lerVirada({ km_a: "10", km_b: "" })).toHaveProperty("erro");
  });
});
