import { expect, it } from "vitest";
import { paginas } from "./paginas";

const linhas = Array.from({ length: 2500 }, (_, i) => i);

it("junta todas as páginas e para no erro", async () => {
  const tudo = await paginas(async (de, ate) => ({ data: linhas.slice(de, ate + 1), error: null }));
  expect(tudo.data).toEqual(linhas);
  const falha = await paginas(async (de) => (de ? { data: null, error: "x" } : { data: linhas.slice(0, 1000), error: null }));
  expect(falha).toEqual({ data: null, error: "x" });
});
