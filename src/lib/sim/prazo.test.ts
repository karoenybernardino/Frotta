// @vitest-environment node
import { expect, it } from "vitest";
import { prazoDeEnvio } from "./prazo.ts";

it("prazo é o dia 30 do mês seguinte; em fevereiro, o último dia (plano 6.1, pergunta 5)", () => {
  expect(prazoDeEnvio("202601")).toBe("2026-02-28");
  expect(prazoDeEnvio("202701")).toBe("2027-02-28");
  expect(prazoDeEnvio("202801")).toBe("2028-02-29");
  expect(prazoDeEnvio("202603")).toBe("2026-04-30");
  expect(prazoDeEnvio("202612")).toBe("2027-01-30");
  expect(() => prazoDeEnvio("202613")).toThrow();
});
