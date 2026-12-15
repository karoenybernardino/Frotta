// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calcularTotal, totalConfere } from "@/lib/sim/cruzar";
import { cpfValido, esquemaAbastecimento, fecharNumeros, fixar, referenciaDe } from "./abastecimento";
import { calcularAlertas, precoDoContrato, type Leitura } from "./alertas";
import { conferir, resumo, type Fatos } from "./conferencia";

const base = {
  veiculo_id: "00000000-0000-4000-8000-000000000001", data: "2026-03-10", hora: "", odometro: "84910", combustivel: "D",
  quantidade: "58,2", preco_unitario: "6,59", valor_total: "", tipo_pagamento: "1",
  fornecedor_id: "00000000-0000-4000-8000-000000000002", cpf_responsavel: "529.982.247-25", nome_responsavel: "Servidor Fictício", empenho: "",
};

describe("CPF e números", () => {
  it("confere os dígitos do CPF", () => {
    expect(cpfValido("52998224725")).toBe(true);
    expect(cpfValido("52998224726")).toBe(false);
    expect(cpfValido("11111111111")).toBe(false);
    expect(cpfValido("1234567890")).toBe(false);
  });
  it("padroniza as casas", () => {
    expect(fixar("40.1", 3)).toBe("40.100");
    expect(fixar("6", 2)).toBe("6.00");
  });
  it("total: calcula com meio para cima e aceita a folga do preço de 3 casas", () => {
    expect(calcularTotal("40.123", "6.59")).toBe("264.41");
    expect(calcularTotal("0.001", "1.00")).toBe("0.00");
    expect(calcularTotal("0.500", "0.01")).toBe("0.01"); // 0,005 sobe
    expect(totalConfere("40.123", "6.59", "264.20")).toBe(true);
    expect(totalConfere("40.123", "6.59", "264.19")).toBe(false);
  });
  it("fecharNumeros acusa o total que não bate, no limite", () => {
    expect(fecharNumeros({ quantidade: "58.2", preco_unitario: "6.59", valor_total: null })).toEqual({ quantidade: "58.200", preco_unitario: "6.59", valor_total: "383.54" });
    expect("erro" in fecharNumeros({ quantidade: "40.123", preco_unitario: "6.59", valor_total: "264.19" })).toBe(true);
    expect("erro" in fecharNumeros({ quantidade: "40.123", preco_unitario: "6.59", valor_total: "264.20" })).toBe(false);
  });
  it("mês da remessa", () => expect(referenciaDe("2026-03-10")).toBe("202603"));
});

describe("esquema do formulário", () => {
  it("aceita um lançamento certo e tira a pontuação do CPF", () => {
    const r = esquemaAbastecimento.safeParse(base);
    expect(r.success && r.data.cpf_responsavel).toBe("52998224725");
  });
  it.each([
    ["odometro", "1000000"], ["odometro", "84,9"], ["quantidade", "0"], ["quantidade", "40,1234"], ["preco_unitario", "6,599"],
    ["combustivel", "F"], ["tipo_pagamento", "5"], ["cpf_responsavel", "12345678900"], ["hora", "25:00"],
  ])("recusa %s = %s", (campo, valor) => {
    expect(esquemaAbastecimento.safeParse({ ...base, [campo]: valor }).success).toBe(false);
  });
  it("hodômetro 999999 passa", () => expect(esquemaAbastecimento.safeParse({ ...base, odometro: "999999" }).success).toBe(true));
});

const anterior = (data: string, odometro: number, quantidade = "40.000", hora: string | null = "08:00"): Leitura => ({ data, hora, odometro, quantidade });
const novo = { data: "2026-03-10", hora: "20:00" as string | null, odometro: 1000, quantidade: "40.000", preco_unitario: "6.00" };

describe("alertas, nos limites", () => {
  it("intervalo: 11h59 alerta, 12h não", () => {
    expect(calcularAlertas({ ...novo, hora: "19:59" }, [anterior("2026-03-10", 900, "30", "08:00")], null)).toContain("intervalo");
    expect(calcularAlertas(novo, [anterior("2026-03-10", 900, "30", "08:00")], null)).not.toContain("intervalo");
  });
  it("intervalo usa o limite da entidade", () => {
    expect(calcularAlertas(novo, [anterior("2026-03-10", 900, "30", "08:00")], null, { intervalo_abastecimento: "13" })).toContain("intervalo");
  });
  it("duplicado: até 1 km e 1 L", () => {
    expect(calcularAlertas(novo, [anterior("2026-03-09", 999, "41.000")], null)).toContain("duplicado");
    expect(calcularAlertas(novo, [anterior("2026-03-09", 998, "40.000")], null)).not.toContain("duplicado");
    expect(calcularAlertas(novo, [anterior("2026-03-09", 1000, "41.001")], null)).not.toContain("duplicado");
  });
  it("preço contra o contrato: R$ 0,01 de tolerância", () => {
    expect(calcularAlertas({ ...novo, preco_unitario: "6.60" }, [], "6.590")).toEqual([]);
    expect(calcularAlertas({ ...novo, preco_unitario: "6.61" }, [], "6.590")).toEqual(["preco_contrato"]);
  });
  it("preço impossível: até R$ 1,00", () => {
    expect(calcularAlertas({ ...novo, preco_unitario: "1.00" }, [], null)).toContain("preco_impossivel");
    expect(calcularAlertas({ ...novo, preco_unitario: "1.01" }, [], null)).not.toContain("preco_impossivel");
  });
  it("hodômetro repetido: 3 seguidos em dias diferentes", () => {
    const dois = [anterior("2026-03-09", 1000, "10"), anterior("2026-03-08", 1000, "20")];
    expect(calcularAlertas(novo, dois, null)).toContain("hodometro_repetido");
    expect(calcularAlertas(novo, [dois[0]!, anterior("2026-03-08", 990, "20")], null)).not.toContain("hodometro_repetido");
    expect(calcularAlertas(novo, [dois[0]!], null)).not.toContain("hodometro_repetido");
  });
  it("preço do contrato vigente do fornecedor", () => {
    const contratos = [{ fornecedor_id: "f", inicio: "2026-01-01", fim: "2026-12-31", precos: { D: "6.590" } }];
    expect(precoDoContrato(contratos, "f", "2026-03-10", "D")).toBe("6.590");
    expect(precoDoContrato(contratos, "f", "2027-01-01", "D")).toBeNull();
    expect(precoDoContrato(contratos, "g", "2026-03-10", "D")).toBeNull();
  });
});

describe("conferência da tela, no limite", () => {
  const fatos: Fatos = {
    ultimaLeitura: 84910, capacidadeTanque: 90, combustivelCadastro: "D", temDestinacao: true, anteriores: [], contratos: [], limites: {},
    tipoFornecedor: { posto: "posto", adm: "administradora" },
  };
  const entrada = { data: "2026-03-10", hora: "", odometro: "84910", combustivel: "D", quantidade: "90", preco: "6,59", pagamento: "1", fornecedor: "posto" };
  const travas = (e: Partial<typeof entrada>, f: Partial<Fatos> = {}) => resumo(conferir({ ...entrada, ...e }, { ...fatos, ...f })).travas;

  it("o limite exato passa", () => expect(travas({})).toBe(0));
  it("hodômetro um a menos e litros acima do tanque travam", () => {
    expect(travas({ odometro: "84909" })).toBe(1);
    expect(travas({ quantidade: "90,001" })).toBe(1);
  });
  it("combustível: flex aceita G e E, não D", () => {
    expect(travas({ combustivel: "E" }, { combustivelCadastro: "F" })).toBe(0);
    expect(travas({ combustivel: "D" }, { combustivelCadastro: "F" })).toBe(1);
    expect(travas({ combustivel: "G" })).toBe(1);
  });
  it("cartão combustível pede a administradora", () => {
    expect(travas({ pagamento: "2", fornecedor: "posto" })).toBe(1);
    expect(travas({ pagamento: "2", fornecedor: "adm" })).toBe(0);
    expect(travas({ pagamento: "1", fornecedor: "adm" })).toBe(1);
    expect(travas({ pagamento: "3", fornecedor: "adm" })).toBe(0);
  });
  it("sem destinação trava", () => expect(travas({}, { temDestinacao: false })).toBe(1));
});
