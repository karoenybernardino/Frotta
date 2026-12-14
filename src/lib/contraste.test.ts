import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { contraste } from "./contraste";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

// Lê os tokens HEX de um bloco do CSS; o teste nunca copia valores.
function tokens(seletor: string): Record<string, string> {
  const inicio = css.indexOf(`${seletor} {`);
  if (inicio < 0) throw new Error(`Bloco ${seletor} não encontrado no globals.css`);
  const bloco = css.slice(inicio, css.indexOf("}", inicio));
  return Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)].map((m) => [m[1], m[2]]));
}

const claro = tokens(":root");
const modos = { claro, escuro: { ...claro, ...tokens('[data-tema="escuro"]') } };

test("razão de contraste segue a WCAG", () => {
  expect(contraste("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
  expect(contraste("#777777", "#777777")).toBeCloseTo(1, 5);
});

test("HEX inválido é recusado", () => {
  expect(() => contraste("#FFF", "#000000")).toThrow();
});

describe.each(Object.entries(modos))("modo %s", (_, t) => {
  const textos = ["text", "text-muted", "accent-text", "sucesso", "erro", "info"];
  const fundos = ["bg", "surface"];

  test.each(textos.flatMap((x) => fundos.map((f) => [x, f])))("%s sobre %s tem pelo menos 4,5:1", (x, f) => {
    expect(t[x], `token --${x}`).toBeDefined();
    expect(t[f], `token --${f}`).toBeDefined();
    expect(contraste(t[x]!, t[f]!)).toBeGreaterThanOrEqual(4.5);
  });

  test("texto do botão âmbar sobre o âmbar tem pelo menos 3:1", () => {
    expect(contraste(t["accent"]!, t["accent-contraste"]!)).toBeGreaterThanOrEqual(3);
  });
});

// Âmbar como texto não vai no item marcado (2,8:1): lá o texto é branco e o âmbar fica só no ícone.
test.each([
  ["text", "petroleo"], ["text", "petroleo-medio"], ["text-muted", "petroleo"], ["erro", "petroleo"], ["erro", "petroleo-medio"], ["accent-text", "petroleo"],
])("barra lateral: %s sobre %s tem pelo menos 4,5:1", (x, fundo) => {
  const logo = tokens("@utility cores-logo");
  // --accent-text é var(--ambar) na barra: o leitor de tokens só pega HEX.
  const cor = x === "accent-text" ? claro["ambar"]! : logo[x]!;
  expect(contraste(cor, claro[fundo]!)).toBeGreaterThanOrEqual(4.5);
});
