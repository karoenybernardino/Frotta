import { describe, expect, it } from "vitest";
import { esquemaCodigo, esquemaConfirmacao, esquemaCota, esquemaPedidoServico, esquemaRegra, esquemaRequisicao, menorValor, totalEmReais } from "./requisicoes";

const G = "00000000-0000-0000-0000-000000000001";

describe("requisição", () => {
  it("aceita litros com vírgula e recusa zero", () => {
    expect(esquemaRequisicao.safeParse({ veiculo: G, fornecedor: G, combustivel: "D", litros: "30,5" }).success).toBe(true);
    expect(esquemaRequisicao.safeParse({ veiculo: G, fornecedor: G, combustivel: "D", litros: "0" }).success).toBe(false);
    expect(esquemaRequisicao.safeParse({ veiculo: G, fornecedor: G, combustivel: "X", litros: "5" }).success).toBe(false);
  });
  it("código vira maiúsculo e tem formato fixo", () => {
    expect(esquemaCodigo.parse({ codigo: " req-2026-0152 " }).codigo).toBe("REQ-2026-0152");
    expect(esquemaCodigo.safeParse({ codigo: "2026-152" }).success).toBe(false);
  });
  it("confirmação do posto pede CPF com 11 números", () => {
    const base = { codigo: "REQ-2026-0001", odometro: "1000", litros: "30", preco: "5,89", nome: "Servidor Fictício" };
    expect(esquemaConfirmacao.safeParse({ ...base, cpf: "529.982.247-25" }).success).toBe(true);
    expect(esquemaConfirmacao.safeParse({ ...base, cpf: "123" }).success).toBe(false);
  });
});

describe("regra e cota", () => {
  it("validade de 1 a 168 horas", () => {
    expect(esquemaRegra.safeParse({ exigir: "sim", horas: "24" }).success).toBe(true);
    expect(esquemaRegra.safeParse({ exigir: "sim", horas: "0" }).success).toBe(false);
    expect(esquemaRegra.safeParse({ exigir: "sim", horas: "169" }).success).toBe(false);
  });
  it("cota é de um veículo ou de uma secretaria", () => {
    expect(esquemaCota.safeParse({ veiculo: G, unidade: "", litros: "100" }).success).toBe(true);
    expect(esquemaCota.safeParse({ veiculo: G, unidade: G, litros: "100" }).success).toBe(false);
    expect(esquemaCota.safeParse({ veiculo: "", unidade: "", litros: "100" }).success).toBe(false);
  });
});

describe("manutenção", () => {
  it("de 1 a 5 oficinas", () => {
    const base = { veiculo: G, descricao: "Freio fazendo barulho" };
    expect(esquemaPedidoServico.safeParse({ ...base, oficinas: [G] }).success).toBe(true);
    expect(esquemaPedidoServico.safeParse({ ...base, oficinas: [] }).success).toBe(false);
    expect(esquemaPedidoServico.safeParse({ ...base, oficinas: Array(6).fill(G) }).success).toBe(false);
  });
  it("menor valor ignora quem ainda não orçou", () => {
    expect(menorValor([null, 800, 1000])).toBe(800);
    expect(menorValor([null])).toBeNull();
  });
  it("total em reais sem erro de ponto flutuante", () => {
    expect(totalEmReais("30", "5.89")).toBe("176,70");
    expect(totalEmReais("10.5", "6.1")).toBe("64,05");
  });
});
