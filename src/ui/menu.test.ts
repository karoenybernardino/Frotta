import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { MENU, menuPara } from "./menu";

const itens = MENU.flatMap((e) => e.itens ?? [e]);

// O menu não pode prometer tela que a página recusa, nem esconder a que ela aceita.
test("os perfis de cada item são os mesmos que a página exige", () => {
  for (const i of itens) {
    const pagina = readFileSync(`src/app/(logado)${i.href}/page.tsx`, "utf8");
    const chamada = /exigirPapel\(([^)]*)\)/.exec(pagina)?.[1];
    if (!chamada) expect(i.papeis, i.href).toBeUndefined();
    else if (!chamada.startsWith("...")) expect(i.papeis, i.href).toEqual([...chamada.matchAll(/"(\w+)"/g)].map((m) => m[1]));
  }
});

test("o perfil só vê o que abre, e grupo vazio some", () => {
  const nomes = menuPara(MENU, ["administrador"]).flatMap((e) => (e.itens ?? [e]).map((i) => i.nome));
  expect(nomes).toContain("Requisições");
  expect(nomes).not.toContain("Presenças no posto");
  expect(menuPara(MENU, ["solicitante"]).map((e) => e.nome)).not.toContain("Prestação de contas (SIM)");
});
