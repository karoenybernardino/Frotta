// @vitest-environment node
import { expect, test } from "vitest";
import { esquemaTrocaSenha, rotuloPerfil, situacaoFator } from "./regras";

const erro = (atual: string, senha: string, confirmacao = senha) =>
  esquemaTrocaSenha.safeParse({ atual, senha, confirmacao }).error?.issues[0]?.message;

test("troca de senha pede a atual e usa a mesma regra da senha nova", () => {
  expect(erro("Antiga12345", "Abcdefgh12")).toBeUndefined();
  expect(erro("", "Abcdefgh12")).toBe("Digite a senha que você usa hoje.");
  expect(erro("x".repeat(201), "Abcdefgh12")).toBe("Digite a senha que você usa hoje.");
  expect(erro("Antiga12345", "curta")).toBe("A senha precisa ter pelo menos 10 caracteres.");
  expect(erro("Antiga12345", "Abcdefgh12", "Abcdefgh13")).toBe("As duas senhas não são iguais.");
  expect(erro("Abcdefgh12", "Abcdefgh12")).toBe("A nova senha precisa ser diferente da atual.");
});

test("o perfil aparece em português, com todos os papéis da pessoa", () => {
  expect(rotuloPerfil("usuarios", ["gestor_geral"])).toBe("Gestor geral da frota");
  expect(rotuloPerfil("usuarios", ["administrador", "fiscal_contrato", "administrador"])).toBe("Administrador, Fiscal do contrato");
  expect(rotuloPerfil("usuarios", [])).toBe("Sem perfil definido");
  expect(rotuloPerfil("equipe", [])).toBe("Equipe FROTTA");
});

test("segundo fator: situação e se pode ser desligado", () => {
  expect(situacaoFator(true, true)).toEqual({ ligado: true, texto: "O segundo fator é obrigatório para o seu perfil e não pode ser desligado." });
  expect(situacaoFator(false, false)).toEqual({ ligado: false, texto: "O segundo fator não é obrigatório para o seu perfil." });
  expect(situacaoFator(true, false).ligado).toBe(true);
});
