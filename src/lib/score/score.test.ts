import { expect, test } from "vitest";
import { nivel, nota, type LinhaScore } from "./score";

const limpo: LinhaScore = { condutor_id: "1", nome: "Motorista", secretaria: "Saúde", multas: 0, ocorrencias: 0, atrasos: 0, consumo: 0 };

test("cada critério tira o peso até o teto", () => {
  expect(nota(limpo)).toBe(100);
  expect(nota({ ...limpo, multas: 1, atrasos: 1 })).toBe(87);
  expect(nota({ ...limpo, multas: 10, ocorrencias: 10, atrasos: 10, consumo: 10 })).toBe(20);
  expect([nivel(85).texto, nivel(84).texto, nivel(64).texto]).toEqual(["Ótimo", "Atenção", "Precisa melhorar"]);
});
