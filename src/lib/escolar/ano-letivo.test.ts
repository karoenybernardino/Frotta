import { expect, test } from "vitest";
import { avisoAnoLetivo } from "./regras";

test("aviso do ano letivo: sem data, a 15 dias e antes disso", () => {
  expect(avisoAnoLetivo(null, "2027-12-01")).toContain("Defina");
  expect(avisoAnoLetivo("2027-11-30", "2027-12-01")).toContain("Defina");
  expect(avisoAnoLetivo("2027-12-16", "2027-12-01")).toContain("16/12/2027");
  expect(avisoAnoLetivo("2027-12-17", "2027-12-01")).toBeNull();
});
