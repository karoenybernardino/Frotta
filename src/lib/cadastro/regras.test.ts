import { describe, expect, it } from "vitest";
import { esquemaNovaSenha } from "../acesso/regras";
import { esquemaUsuario, gerarSenha } from "./regras";

const UNIDADE = "00000000-0000-0000-0000-0000000000d1";
const base = { nome: "Pessoa Fictícia", cpf: "111.111.111-11", unidade: "" };

describe("cadastro de usuário", () => {
  it("limpa a máscara do CPF e deixa perfil geral sem unidade", () => {
    const r = esquemaUsuario.parse({ ...base, papel: "gestor_geral", unidade: UNIDADE });
    expect(r).toMatchObject({ cpf: "11111111111", unidade: null });
  });

  it("exige unidade nos perfis de unidade e recusa perfil inventado", () => {
    expect(esquemaUsuario.safeParse({ ...base, papel: "responsavel_transporte" }).success).toBe(false);
    // Fiscal sem unidade vale para a entidade toda.
    expect(esquemaUsuario.parse({ ...base, papel: "fiscal_contrato" }).unidade).toBeNull();
    expect(esquemaUsuario.safeParse({ ...base, papel: "fiscal_contrato", unidade: UNIDADE }).success).toBe(true);
    expect(esquemaUsuario.safeParse({ ...base, papel: "superusuario" }).success).toBe(false);
  });

  it("recusa CPF incompleto", () => {
    expect(esquemaUsuario.safeParse({ ...base, cpf: "123", papel: "administrador" }).success).toBe(false);
  });

  it("a senha provisória passa na regra da senha", () => {
    for (let i = 0; i < 200; i++) {
      const senha = gerarSenha();
      expect(esquemaNovaSenha.safeParse({ senha, confirmacao: senha }).success).toBe(true);
    }
  });
});
