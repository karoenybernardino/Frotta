import { describe, expect, it } from "vitest";
import { consumoBaixo, projetar, TELA } from "./ao-vivo";

describe("projetar", () => {
  it("norte fica em cima e leste à direita, dentro do desenho", () => {
    const f = projetar([{ latitude: -3.8, longitude: -38.6 }, { latitude: -3.7, longitude: -38.5 }]);
    const sul = f({ latitude: -3.8, longitude: -38.6 });
    const norte = f({ latitude: -3.7, longitude: -38.5 });
    expect(norte.y).toBeLessThan(sul.y);
    expect(norte.x).toBeGreaterThan(sul.x);
    for (const p of [sul, norte]) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(TELA.largura);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(TELA.altura);
    }
  });
  it("um ponto só vai para o meio; sem ponto também", () => {
    expect(projetar([{ latitude: -3.7, longitude: -38.5 }])({ latitude: -3.7, longitude: -38.5 })).toEqual({ x: TELA.largura / 2, y: TELA.altura / 2 });
    expect(projetar([])({ latitude: 0, longitude: 0 })).toEqual({ x: TELA.largura / 2, y: TELA.altura / 2 });
  });
});

describe("consumoBaixo", () => {
  it("só alerta quando passa de 20% abaixo da média", () => {
    expect(consumoBaixo({ km_por_litro: 7.9, media_6m: 10 })).toBe(true);
    expect(consumoBaixo({ km_por_litro: 8, media_6m: 10 })).toBe(false);
    expect(consumoBaixo({ km_por_litro: null, media_6m: 10 })).toBe(false);
    expect(consumoBaixo({ km_por_litro: 5, media_6m: null })).toBe(false);
  });
});
