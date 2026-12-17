import { describe, expect, it } from "vitest";
import { diferencaAjuste, esquemaAjuste, esquemaTransferencia, situacaoTanque } from "./tanques";

const A = "00000000-0000-0000-0000-000000000001";
const B = "00000000-0000-0000-0000-000000000002";

describe("tanque próprio", () => {
  it("ajuste acima de 2% avisa o controle interno", () => {
    expect(diferencaAjuste(400, 390)).toMatchObject({ dif: -10, acima: true });
    expect(diferencaAjuste(1000, 985).acima).toBe(false);
    expect(diferencaAjuste(0, 50).acima).toBe(true);
  });
  it("o ajuste pede justificativa de 20 letras", () => {
    expect(esquemaAjuste.safeParse({ tanque: A, medicao: "390,5", justificativa: "curto" }).success).toBe(false);
    expect(esquemaAjuste.parse({ tanque: A, medicao: "1.390,5", justificativa: "Evaporação e erro de leitura." }).medicao).toBe("1390.5");
  });
  it("transferência exige tanques diferentes", () => {
    expect(esquemaTransferencia.safeParse({ origem: A, destino: A, litros: "10" }).success).toBe(false);
    expect(esquemaTransferencia.safeParse({ origem: A, destino: B, litros: "10" }).success).toBe(true);
  });
  it("estoque baixo e vazio", () => {
    expect(situacaoTanque(0, 100).nivel).toBe("erro");
    expect(situacaoTanque(100, 100).nivel).toBe("aviso");
    expect(situacaoTanque(101, 100).nivel).toBe("ok");
  });
});
