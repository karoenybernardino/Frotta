// Abastecimento na estrada: o que o motorista registra. Sem banco.
import { z } from "zod";
import { esquemaAbastecimento } from "@/lib/abastecimento/abastecimento";

export const FORMAS_ESTRADA = {
  "2": "Cartão combustível",
  "4": "Dinheiro adiantado (suprimento de fundos)",
  "1": "Posto credenciado, para faturar",
} as const;

export const esquemaEstrada = esquemaAbastecimento
  .pick({ veiculo_id: true, data: true, odometro: true, combustivel: true, quantidade: true, preco_unitario: true, valor_total: true })
  .extend({
    hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a hora como 14:30."),
    tipo_pagamento: z.enum(["2", "4", "1"], "Escolha como pagou."),
    posto: z.string().trim().min(2, "Digite o nome do posto.").max(60, "Nome do posto com até 60 letras."),
  });
