import { expect, test } from "vitest";
import { resolverTema } from "./tema";

test.each([
  [null, false, "escuro"],
  ["lixo", false, "escuro"],
  ["aparelho", true, "escuro"],
  ["aparelho", false, "claro"],
  ["claro", true, "claro"],
  ["escuro", false, "escuro"],
] as const)("gravado %s com aparelho escuro=%s abre no %s", (gravado, aparelhoEscuro, esperado) => {
  expect(resolverTema(gravado, aparelhoEscuro)).toBe(esperado);
});
