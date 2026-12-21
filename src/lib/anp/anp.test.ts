import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { comparar, lerCsvAnp, porcento } from "./anp";

test("margem de 10% no município e 15% no estado", () => {
  expect(comparar({ preco: 6.6, anp: 6, nivel: "municipio" }).acima).toBe(false);
  expect(comparar({ preco: 6.67, anp: 6, nivel: "municipio" }).acima).toBe(true);
  expect(comparar({ preco: 6.67, anp: 6, nivel: "estado" }).acima).toBe(false);
  expect(comparar({ preco: 6, anp: null, nivel: null }).texto).toBe("Sem referência");
  expect(porcento(0.031)).toBe("+3,1%");
});

test("lê o extrato de docs/dados e recusa arquivo estranho", () => {
  const r = lerCsvAnp(readFileSync("docs/dados/anp-ceara-semana-2026-11-22.csv", "utf8"));
  expect("linhas" in r && r.linhas.length).toBe(58);
  expect("erro" in lerCsvAnp("a;b\n1;2")).toBe(true);
});
