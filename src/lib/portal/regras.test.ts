import { describe, expect, it } from "vitest";
import { agruparGastos, esquemaPedidoCidadao, mesDoPortal, tabela, tabelaGastos, type Gasto } from "./regras";

const g = (mes: string, secretaria: string, valor: number, litros: number | null = null): Gasto => ({
  mes, placa: "AAA0A00", veiculo: "Modelo", secretaria, combustivel: valor, manutencao: 0.1, locacao: 0.2,
  km: 100, km_consumo: litros ? 100 : null, litros,
});

describe("portal", () => {
  it("usa o último mês fechado quando o pedido é inválido ou futuro", () => {
    expect(mesDoPortal(undefined, "2026-01-05")).toBe("2025-12");
    expect(mesDoPortal("2026-02", "2026-01-05")).toBe("2025-12");
    expect(mesDoPortal("2026-01", "2026-01-05")).toBe("2026-01");
  });

  it("agrupa por mês (três) e por secretaria (um mês), sem erro de centavo", () => {
    const gastos = [g("2026-01", "Saúde", 9), g("2026-03", "Saúde", 10), g("2026-04", "Saúde", 10), g("2026-04", "Obras", 20)];
    expect(agruparGastos(gastos, "mes", "2026-04").map((l) => l.nome)).toEqual(["2026-03", "2026-04"]);
    const porSecretaria = agruparGastos(gastos, "secretaria", "2026-04");
    expect(porSecretaria.map((l) => [l.nome, l.total])).toEqual([["Obras", 20.3], ["Saúde", 10.3]]);
  });

  it("km/L sem dado nunca vira zero", () => {
    expect(tabelaGastos([g("2026-04", "Saúde", 10)], "secretaria", "2026-04").linhas[0]!.at(-1)).toBe("sem dado");
    expect(tabelaGastos([g("2026-04", "Saúde", 10, 20)], "secretaria", "2026-04").linhas[0]!.at(-1)).toBe("5,0");
  });

  it("fornecedor pessoa física sai sem documento nem endereço", () => {
    const linhas = tabela("fornecedores", [{ nome: "Fornecedor Fictício", tipo: "oficina", cnpj: null, endereco: null, contratos: null }]).linhas;
    expect(linhas[0]).toEqual(["Fornecedor Fictício", "", "", "Manutenção", ""]);
  });

  it("confere o pedido do cidadão", () => {
    const base = { cnpj: "00000000000191", nome: "Pessoa Fictícia", documento: "000.000.001-91", email: "a@exemplo.test", assunto: "Combustível", descricao: "Total gasto por secretaria." };
    expect(esquemaPedidoCidadao.parse(base).documento).toBe("00000000191");
    expect(esquemaPedidoCidadao.safeParse({ ...base, documento: "123" }).success).toBe(false);
  });
});
