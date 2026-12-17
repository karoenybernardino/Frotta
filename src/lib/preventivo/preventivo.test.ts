import { describe, expect, it } from "vitest";
import { esquemaPlano, esquemaPneu, situacaoPlano, situacaoPneu } from "./preventivo";

const G = "00000000-0000-0000-0000-000000000001";

describe("plano preventivo", () => {
  it("por km: perto quando falta 10% do intervalo", () => {
    const base = { medido_em: "km", intervalo: 10000, ultima_data: null, ultima_leitura: 1000, hoje: "2026-12-20" };
    expect(situacaoPlano({ ...base, atual: 5000 })).toMatchObject({ falta: 6000, nivel: "ok" });
    expect(situacaoPlano({ ...base, atual: 10100 })).toMatchObject({ falta: 900, nivel: "aviso" });
    expect(situacaoPlano({ ...base, atual: 11000 })).toMatchObject({ falta: 0, nivel: "erro" });
  });
  it("por meses: conta a partir da última revisão", () => {
    const base = { medido_em: "meses", intervalo: 6, ultima_data: "2026-06-20", ultima_leitura: null, atual: null };
    expect(situacaoPlano({ ...base, hoje: "2026-12-10" }).nivel).toBe("aviso");
    expect(situacaoPlano({ ...base, hoje: "2026-12-21" }).nivel).toBe("erro");
    expect(situacaoPlano({ ...base, hoje: "2026-08-01" }).nivel).toBe("ok");
  });
  it("por horas sem leitura não inventa situação", () => {
    expect(situacaoPlano({ medido_em: "horas", intervalo: 250, ultima_data: null, ultima_leitura: 0, atual: null, hoje: "2026-12-20" }).nivel).toBe("neutro");
  });
  it("o esquema pede a data para meses e a leitura para km", () => {
    expect(esquemaPlano.safeParse({ veiculo: G, item: "Óleo", medido_em: "meses", intervalo: "6" }).success).toBe(false);
    expect(esquemaPlano.safeParse({ veiculo: G, item: "Óleo", medido_em: "meses", intervalo: "6", data: "2026-06-01" }).success).toBe(true);
    expect(esquemaPlano.safeParse({ veiculo: G, item: "Óleo", medido_em: "km", intervalo: "10000" }).success).toBe(false);
    expect(esquemaPlano.safeParse({ veiculo: G, item: "Óleo", medido_em: "km", intervalo: "10000", leitura: "500" }).success).toBe(true);
  });
});

describe("pneus", () => {
  it("sulco abaixo de 1,6 mm é ilegal", () => {
    expect(situacaoPneu(1.5).nivel).toBe("erro");
    expect(situacaoPneu(1.6).nivel).toBe("aviso");
    expect(situacaoPneu(2.9).nivel).toBe("aviso");
    expect(situacaoPneu(3).nivel).toBe("ok");
  });
  it("aceita sulco com vírgula", () => {
    expect(esquemaPneu.parse({ veiculo: G, posicao: "DE", fogo: "F1", km: "1000", sulco: "8,5" }).sulco).toBe("8.5");
  });
});
