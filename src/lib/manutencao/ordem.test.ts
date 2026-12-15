// @vitest-environment node
import { describe, expect, it } from "vitest";
import { conferir, travas, type Fatos } from "./conferencia";
import { esquemaLinha, esquemaOrdem, somarValores } from "./ordem";

const base = {
  numero: "0231", data_os: "2026-11-04", fornecedor_id: "00000000-0000-4000-8000-000000000002", numero_empenho: "11090012",
  data_empenho: "2026-11-04", cpf_responsavel: "529.982.247-25", nome_responsavel: "Responsável Fictício",
  veiculo_id: "00000000-0000-4000-8000-000000000001", odometro: "146920", valor_total: "2.310,00", descricao: "Revisão de freios",
};
const erro = (extra: Record<string, string>) => {
  const r = esquemaOrdem.safeParse({ ...base, ...extra });
  return r.success ? null : r.error.issues[0]!.message;
};

describe("esquema da ordem", () => {
  it("aceita o formulário certo e padroniza", () => {
    const r = esquemaOrdem.parse(base);
    expect(r).toMatchObject({ cpf_responsavel: "52998224725", valor_total: "2310.00", odometro: 146920 });
  });
  it("limites: número 10, empenho 8, serviço 255, hodômetro 999999", () => {
    expect(erro({ numero: "1234567890" })).toBeNull();
    expect(erro({ numero: "12345678901" })).toMatch(/até 10/);
    expect(erro({ numero_empenho: "12345678" })).toBeNull();
    expect(erro({ numero_empenho: "123456789" })).toMatch(/até 8/);
    expect(erro({ descricao: "a".repeat(255) })).toBeNull();
    expect(erro({ descricao: "a".repeat(256) })).toMatch(/até 255/);
    expect(erro({ odometro: "999999" })).toBeNull();
    expect(erro({ odometro: "1000000" })).toMatch(/999\.999/);
  });
  it("valor maior que zero, com até 2 casas", () => {
    expect(erro({ valor_total: "0,01" })).toBeNull();
    expect(erro({ valor_total: "0" })).toMatch(/maior que zero/);
    expect(erro({ valor_total: "10,123" })).toMatch(/2 casas/);
  });
  it("CPF com dígito errado e oficina em branco", () => {
    expect(erro({ cpf_responsavel: "529.982.247-26" })).toMatch(/não é válido/);
    expect(erro({ fornecedor_id: "" })).toMatch(/oficina/);
  });
  it("a linha avulsa pede a ordem e o veículo", () => {
    expect(esquemaLinha.safeParse({ os_id: base.fornecedor_id, veiculo_id: base.veiculo_id, odometro: "10", valor_total: "5", descricao: "x" }).success).toBe(true);
    expect(esquemaLinha.safeParse({ os_id: "", veiculo_id: base.veiculo_id, odometro: "10", valor_total: "5", descricao: "x" }).success).toBe(false);
  });
  it("soma em centavos, sem erro de ponto flutuante", () => {
    expect(somarValores(["0.10", "0.20"])).toBe("0.30");
    expect(somarValores(["2310.00", "760.5"])).toBe("3070.50");
    expect(somarValores([])).toBe("0.00");
  });
});

describe("conferência enquanto digita", () => {
  const fatos: Fatos = { ultimaLeitura: 1000, temDestinacao: true, destinacao: "Saúde, Hospital" };
  const entrada = { data_os: "2026-03-10", data_empenho: "2026-03-10", odometro: "1000", descricao: "", veiculo: "v" };
  it("empenho no dia passa; um dia depois trava", () => {
    expect(travas(conferir(entrada, fatos))).toBe(0);
    expect(travas(conferir({ ...entrada, data_empenho: "2026-03-11" }, fatos))).toBe(1);
  });
  it("hodômetro igual passa; um a menos trava", () => {
    expect(travas(conferir({ ...entrada, odometro: "999" }, fatos))).toBe(1);
  });
  it("sem destinação trava; sem veículo só espera", () => {
    expect(travas(conferir(entrada, { ...fatos, temDestinacao: false }))).toBe(1);
    expect(travas(conferir(entrada, null))).toBe(0);
  });
});
