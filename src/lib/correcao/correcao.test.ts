import { describe, expect, it } from "vitest";
import { conferirTotal994, cpfMascarado, diferencas, ESQUEMAS, esquemaResposta } from "./correcao";

const antes994 = { data: "2026-03-05", odometro: 150, quantidade: 40.5, preco_unitario: 5, valor_total: 202.5, cpf_responsavel: "52998224725", nome_responsavel: "Servidor Fictício" };

describe("diferenças entre o enviado e o corrigido", () => {
  it("compara número pelo valor e não pelo texto", () => {
    expect(diferencas("994", antes994, { ...antes994, quantidade: "40.500", preco_unitario: "5.00", valor_total: "202.50" })).toEqual({});
  });
  it("devolve só o que mudou, com as casas do campo", () => {
    expect(diferencas("994", antes994, { ...antes994, odometro: "145", quantidade: "40.1", nome_responsavel: "Servidor Corrigido" })).toEqual({
      odometro: "145",
      quantidade: "40.100",
      nome_responsavel: "Servidor Corrigido",
    });
  });
  it("995 só olha os seus campos", () => {
    expect(diferencas("995", { odometro: 100, valor_total: 100, descricao: "a", numero: "1" }, { odometro: "100", valor_total: "100.00", descricao: "b", numero: "2" })).toEqual({ descricao: "b" });
  });
});

describe("esquemas", () => {
  const ok = { id: "0f4e7a1c-5b52-4c2b-9a53-1a6f8a3b2c10", motivo: "O servidor digitou o hodômetro errado", data: "2026-03-05", odometro: "145", quantidade: "40,5", preco_unitario: "5,00", valor_total: "202,50", cpf_responsavel: "529.982.247-25", nome_responsavel: "Servidor Fictício" };
  it("aceita o formulário completo e normaliza", () => {
    const r = ESQUEMAS["994"].safeParse(ok);
    expect(r.success && r.data.quantidade).toBe("40.5");
  });
  it("motivo de 20 letras no limite exato", () => {
    expect(ESQUEMAS["994"].safeParse({ ...ok, motivo: "1234567890123456789" }).success).toBe(false);
    expect(ESQUEMAS["994"].safeParse({ ...ok, motivo: "12345678901234567890" }).success).toBe(true);
  });
  it("recusa CPF inválido e hodômetro acima do limite", () => {
    expect(ESQUEMAS["994"].safeParse({ ...ok, cpf_responsavel: "111.111.111-11" }).success).toBe(false);
    expect(ESQUEMAS["994"].safeParse({ ...ok, odometro: "1000000" }).success).toBe(false);
    expect(ESQUEMAS["994"].safeParse({ ...ok, odometro: "999999" }).success).toBe(true);
  });
  it("995 pede serviço de até 255 letras", () => {
    const o = { id: ok.id, motivo: ok.motivo, odometro: "1", valor_total: "10,00" };
    expect(ESQUEMAS["995"].safeParse({ ...o, descricao: "a".repeat(255) }).success).toBe(true);
    expect(ESQUEMAS["995"].safeParse({ ...o, descricao: "a".repeat(256) }).success).toBe(false);
  });
  it("resposta do TCE exige sim ou não e resumo", () => {
    expect(esquemaResposta.safeParse({ id: ok.id, aceita: "talvez", obs: "O TCE respondeu ao pedido" }).success).toBe(false);
    expect(esquemaResposta.safeParse({ id: ok.id, aceita: "sim", obs: "curto" }).success).toBe(false);
    expect(esquemaResposta.safeParse({ id: ok.id, aceita: "sim", obs: "O TCE aceitou o pedido" }).success).toBe(true);
  });
});

describe("total e CPF", () => {
  it("litros × preço precisa bater com o total", () => {
    expect(conferirTotal994({ quantidade: "40.5", preco_unitario: "5.00", valor_total: "202.50" })).toBeNull();
    expect(conferirTotal994({ quantidade: "40.5", preco_unitario: "5.00", valor_total: "300.00" })).toMatch(/não bate/);
  });
  it("mascara o CPF", () => expect(cpfMascarado("52998224725")).toBe("***.982.***-**"));
});
