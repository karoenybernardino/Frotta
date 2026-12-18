import { describe, expect, it } from "vitest";
import { distanciaMetros, esquemaCoordenadas, foraDoRaio } from "./geo";

const ID = "00000000-0000-0000-0000-0000000000a1";

describe("localização", () => {
  it("o mesmo ponto fica a zero metro", () => {
    expect(distanciaMetros({ latitude: -3.73, longitude: -38.52 }, { latitude: -3.73, longitude: -38.52 })).toBe(0);
  });
  it("um grau de latitude tem uns 111 km", () => {
    const d = distanciaMetros({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 });
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });
  it("o alerta desconta a precisão do GPS", () => {
    expect(foraDoRaio(250, 200, 100)).toBe(false);
    expect(foraDoRaio(350, 200, 100)).toBe(true);
    expect(foraDoRaio(201, 200, -5)).toBe(true);
  });
  it("aceita vírgula e recusa fora da faixa", () => {
    expect(esquemaCoordenadas.parse({ id: ID, latitude: "-3,7319", longitude: "-38,5267" }).latitude).toBeCloseTo(-3.7319);
    expect(esquemaCoordenadas.safeParse({ id: ID, latitude: "91", longitude: "0" }).success).toBe(false);
    expect(esquemaCoordenadas.safeParse({ id: ID, latitude: "abc", longitude: "0" }).success).toBe(false);
  });
});
