import { describe, expect, it } from "vitest";
import { consumoBaixo } from "./ao-vivo";

describe("consumoBaixo", () => {
  it("só alerta quando passa de 20% abaixo da média", () => {
    expect(consumoBaixo({ km_por_litro: 7.9, media_6m: 10 })).toBe(true);
    expect(consumoBaixo({ km_por_litro: 8, media_6m: 10 })).toBe(false);
    expect(consumoBaixo({ km_por_litro: null, media_6m: 10 })).toBe(false);
    expect(consumoBaixo({ km_por_litro: 5, media_6m: null })).toBe(false);
  });
});
