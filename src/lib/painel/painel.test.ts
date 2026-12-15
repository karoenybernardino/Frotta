import { describe, expect, it } from "vitest";
import { colunas, kmPorLitro, mediaFrota, porSecretaria, ultimosMeses, variacao, type LinhaConsumo } from "./painel";

const l = (o: Partial<LinhaConsumo> = {}): LinhaConsumo => ({
  veiculo_id: "v", referencia: 202611, abastecimentos: 3, litros: "120.000", valor: "800.00", km_inicial: 1000, km_final: 1300, litros_rodados: "80.000", ...o,
});

describe("consumo", () => {
  it("km por litro é km rodados ÷ litros sem o primeiro abastecimento", () => expect(kmPorLitro(l())).toBe(3.75));
  it("com um abastecimento só, ou sem km rodado, é sem dado e nunca zero", () => {
    expect(kmPorLitro(l({ abastecimentos: 1, litros_rodados: "0.000" }))).toBeNull();
    expect(kmPorLitro(l({ km_final: 1000 }))).toBeNull();
    expect(kmPorLitro(l({ litros_rodados: "0.000" }))).toBeNull();
  });
  it("média da frota é soma de km ÷ soma de litros, ignorando quem não tem dado", () => {
    expect(mediaFrota([l(), l({ km_final: 1100, litros_rodados: "20.000" }), l({ abastecimentos: 1 })])).toBeCloseTo(400 / 100);
    expect(mediaFrota([l({ abastecimentos: 1 })])).toBeNull();
    expect(mediaFrota([])).toBeNull();
  });
});

describe("gasto", () => {
  it("variação sobre o mês anterior; sem anterior, null", () => {
    expect(variacao("96.90", "100.00")).toBeCloseTo(-3.1);
    expect(variacao("10.00", "0")).toBeNull();
  });
  it("seis meses atravessam o ano", () => expect(ultimosMeses("202602")).toEqual(["202509", "202510", "202511", "202512", "202601", "202602"]));
  it("colunas somam por mês e arredondam para milhares", () => {
    const c = colunas([{ referencia: 202611, valor: "1500.00" }, { referencia: 202611, valor: "1000.00" }, { referencia: 202610, valor: "400.00" }], "202611");
    expect(c.at(-1)).toMatchObject({ nome: "nov", milhares: 3 });
    expect(c.at(-2)).toMatchObject({ nome: "out", milhares: 0 });
    expect(c).toHaveLength(6);
  });
  it("secretarias: três maiores, o resto junto e a maior com 100%", () => {
    const r = porSecretaria([
      { secretaria: "Saúde", valor: "100.00" }, { secretaria: "Saúde", valor: "100.00" }, { secretaria: "Educação", valor: "100.00" },
      { secretaria: "Obras", valor: "50.00" }, { secretaria: "A", valor: "10.00" }, { secretaria: "B", valor: "5.00" }, { secretaria: "", valor: "1.00" },
    ]);
    expect(r.map((x) => x.nome)).toEqual(["Saúde", "Educação", "Obras", "Demais secretarias"]);
    expect(r[0]!.largura).toBe(100);
    expect(r[3]!.total).toBe(16);
  });
});
