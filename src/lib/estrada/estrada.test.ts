import { describe, expect, it } from "vitest";
import { esquemaEstrada } from "./estrada";

const certo = {
  veiculo_id: "00000000-0000-0000-0000-0000000000c1", data: "2026-12-20", hora: "14:30", odometro: "1200",
  combustivel: "D", quantidade: "40,5", preco_unitario: "6,59", valor_total: "", tipo_pagamento: "4", posto: "Posto Fictício",
};

describe("abastecimento na estrada", () => {
  it("aceita as três formas de pagar", () => {
    for (const tipo_pagamento of ["1", "2", "4"]) expect(esquemaEstrada.safeParse({ ...certo, tipo_pagamento }).success).toBe(true);
  });
  it("recusa outra forma, sem hora ou sem posto", () => {
    for (const erro of [{ tipo_pagamento: "3" }, { hora: "" }, { posto: " " }]) expect(esquemaEstrada.safeParse({ ...certo, ...erro }).success).toBe(false);
  });
});
