// @vitest-environment node
import { describe, expect, it } from "vitest";
import { selo } from "./evidencia";

describe("selo de evidência", () => {
  it("sem anexo, zero provas", () => expect(selo([])).toMatchObject({ presentes: [], texto: "0 de 5 provas" }));
  it("conta só as provas, sem repetir e sem 'outro'", () => {
    expect(selo(["hodometro", "hodometro", "outro", "nota_fiscal"]).presentes).toEqual(["hodometro", "nota_fiscal"]);
  });
  it("QR e GPS não vêm de anexo", () => expect(selo(["qr", "gps"]).presentes).toEqual([]));
});
