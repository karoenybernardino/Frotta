import { describe, expect, it } from "vitest";
import { franquia, kmNoMes } from "./contratos";

const leituras = [
  { data: "2026-02-10", odometro: 100 },
  { data: "2026-03-05", odometro: 900 },
  { data: "2026-03-28", odometro: 2600 },
];

describe("franquia de km", () => {
  it("conta do fim do mês anterior ao fim do mês", () => {
    expect(kmNoMes(leituras, "202603", 0)).toBe(2500);
    expect(kmNoMes(leituras, "202602", 40)).toBe(60);
    expect(kmNoMes(leituras, "202604", 0)).toBeNull();
  });

  it("no limite exato ainda não passou", () => {
    expect(franquia(2500, 2500).nivel).toBe("ok");
    expect(franquia(2501, 2500)).toEqual({ nivel: "erro", texto: "2.501 km, 1 acima" });
    expect(franquia(null, 2500).nivel).toBe("neutro");
  });
});
