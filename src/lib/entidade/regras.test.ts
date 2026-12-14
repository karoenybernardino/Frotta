import { describe, expect, it } from "vitest";
import { esquemaEntidade, hoje } from "./regras";

const base = {
  nome: "Prefeitura Fictícia",
  cnpj: "00.000.000/0001-91",
  codigo_sim: "2043",
  responsavel_nome: "Pessoa Fictícia",
  responsavel_cargo: "Prefeita",
  responsavel_cpf: "111.111.111-11",
  responsavel_email: "gabinete@exemplo.test",
  responsavel_telefone: "(88) 3500-1200",
  portaria_numero: "045/2026",
  portaria_data: "2026-01-05",
  modelo: "centro",
  linha2: "Secretaria Fictícia",
  rodape: "Rua Fictícia, 1",
};

describe("dados da entidade", () => {
  it("tira a máscara dos números e mantém a portaria como foi digitada", () => {
    expect(esquemaEntidade.parse(base)).toMatchObject({
      cnpj: "00000000000191",
      responsavel_cpf: "11111111111",
      responsavel_telefone: "8835001200",
      portaria_numero: "045/2026",
    });
  });

  it.each([
    ["cnpj", "123"],
    ["codigo_sim", "20A3"],
    ["responsavel_email", "sem-arroba"],
    ["responsavel_telefone", "3500-1200"],
    ["portaria_data", "2999-01-01"],
    ["modelo", "outro"],
    ["rodape", "  "],
  ])("recusa %s inválido", (campo, valor) => {
    expect(esquemaEntidade.safeParse({ ...base, [campo]: valor }).success).toBe(false);
  });

  it("o dia vira à meia-noite do Ceará", () => {
    expect(hoje(new Date("2026-12-15T02:00:00Z"))).toBe("2026-12-14");
  });
});
