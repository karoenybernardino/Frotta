// @vitest-environment node
import { readSheet } from "read-excel-file/node";
import { expect, it } from "vitest";
import { xlsx } from "./xlsx";

it("o Excel escrito é lido de volta: número só em coluna numérica, fórmula vira texto", async () => {
  const bytes = xlsx([["Placa", "Valor (R$)"], ["=A1", "1.234,50"], ["007", "sem dado"]], [1]);
  expect(await readSheet(Buffer.from(bytes))).toEqual([["Placa", "Valor (R$)"], ["=A1", 1234.5], ["007", "sem dado"]]);
});
