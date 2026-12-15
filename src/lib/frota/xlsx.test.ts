// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { celulaEmTexto, lerXlsx } = await import("./xlsx");
const { conferirPlanilha, decodificar, lerCsv } = await import("./planilha");

const pasta = new URL("./__fixtures__/", import.meta.url);

describe("planilha .xlsx", () => {
  it("lê como o CSV, com o zero do RENAVAM de volta", async () => {
    const xlsx = await lerXlsx(new Uint8Array(readFileSync(new URL("frota-ficticia.xlsx", pasta))));
    const csv = lerCsv(decodificar(new Uint8Array(readFileSync(new URL("frota-ficticia.csv", pasta)))));
    expect(xlsx.map((l) => l.slice(0, csv[0]!.length))).toEqual(csv);
    expect(conferirPlanilha(xlsx, 2026).erros).toEqual([]);
  });

  it("data vira AAAA-MM-DD e vazio vira texto vazio", () => {
    expect(celulaEmTexto(new Date(Date.UTC(2026, 2, 5)))).toBe("2026-03-05");
    expect(celulaEmTexto(null)).toBe("");
    expect(celulaEmTexto(10)).toBe("10");
  });
});
