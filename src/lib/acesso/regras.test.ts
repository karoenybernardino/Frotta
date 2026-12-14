// @vitest-environment node
import { expect, test } from "vitest";
import { esquemaLogin, esquemaNovaSenha, hashCodigo, ipDaRequisicao, proximaTela } from "./regras";

test("o código aceita minúsculas e espaços e recusa o que não é código", () => {
  expect(esquemaLogin.parse({ codigo: " sve-4821 ", senha: "x" }).codigo).toBe("SVE-4821");
  for (const codigo of ["SVE4821", "SV-4821", "SVE-48211", "123.456.789-09", ""])
    expect(esquemaLogin.safeParse({ codigo, senha: "x" }).success).toBe(false);
});

test("senha nova: 10 caracteres, maiúscula, minúscula, número e confirmação igual", () => {
  const vale = (senha: string, confirmacao = senha) => esquemaNovaSenha.safeParse({ senha, confirmacao }).success;
  expect(vale("Abcdefgh12")).toBe(true);
  expect(vale("Abcdefg12")).toBe(false);
  expect(vale("abcdefgh12")).toBe(false);
  expect(vale("Abcdefghij")).toBe(false);
  expect(vale("Abcdefgh12", "Abcdefgh13")).toBe(false);
  expect(vale("Aa1" + "é".repeat(35))).toBe(false); // 73 bytes
});

test("o HMAC muda com o segredo e não contém o código", () => {
  const h = hashCodigo("SVE-4821", "s".repeat(32));
  expect(h).toMatch(/^[0-9a-f]{64}$/);
  expect(h).not.toBe(hashCodigo("SVE-4821", "t".repeat(32)));
});

test("IP só quando é um endereço válido", () => {
  expect(ipDaRequisicao(new Headers({ "x-forwarded-for": "10.0.0.1, 10.0.0.2" }))).toBe("10.0.0.1");
  expect(ipDaRequisicao(new Headers({ "x-real-ip": "::1" }))).toBe("::1");
  expect(ipDaRequisicao(new Headers({ "x-real-ip": "nada" }))).toBeNull();
});

test("segundo fator vem antes da troca de senha", () => {
  expect(proximaTela({ exigeFator: true, aal2: false, troca: true })).toBe("/segundo-fator");
  expect(proximaTela({ exigeFator: true, aal2: true, troca: true })).toBe("/nova-senha");
  expect(proximaTela({ exigeFator: false, aal2: false, troca: false })).toBe("/inicio");
});
