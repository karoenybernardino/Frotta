// @vitest-environment node
import { expect, test } from "vitest";
import { codigoDeConferencia, esquemaAssinar, esquemaPedirAssinatura, MAX_LOTE } from "./assinatura";

const G = "00000000-0000-4000-8000-000000000001";

test("o código aceita com ou sem hífen, em qualquer caixa", () => {
  expect(codigoDeConferencia("0a1b-2c3d-4e5f")).toBe("0A1B-2C3D-4E5F");
  expect(codigoDeConferencia(" 0A1B2C3D4E5F ")).toBe("0A1B-2C3D-4E5F");
  expect(codigoDeConferencia("0A1B-2C3D")).toBeNull();
  expect(codigoDeConferencia("zzzz-zzzz-zzzz")).toBeNull();
});

test("assinar: marca, cargo e senha; lote limitado", () => {
  const ok = { ids: [G], cargo: "Gestor da frota", senha: "x" };
  expect(esquemaAssinar.safeParse(ok).success).toBe(true);
  const erro = (o: object) => esquemaAssinar.safeParse({ ...ok, ...o }).error?.issues[0]?.message;
  expect(erro({ ids: [] })).toBe("Marque o que vai assinar.");
  expect(erro({ cargo: "" })).toBe("Informe o seu cargo.");
  expect(erro({ senha: "" })).toBe("Digite a sua senha.");
  expect(erro({ ids: Array(MAX_LOTE + 1).fill(G) })).toBe(`Assine até ${MAX_LOTE} documentos por vez.`);
});

test("pedir assinatura: pelo menos uma pessoa", () => {
  expect(esquemaPedirAssinatura.safeParse({ documento: G, assinantes: [] }).error?.issues[0]?.message).toBe("Escolha quem assina.");
  expect(esquemaPedirAssinatura.safeParse({ documento: G, assinantes: [G] }).success).toBe(true);
});
