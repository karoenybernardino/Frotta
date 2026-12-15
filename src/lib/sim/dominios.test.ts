// @vitest-environment node
import { describe, expect, it } from "vitest";
import { COMBUSTIVEIS, COMBUSTIVEIS_994, FINALIDADES, FORMAS_COBRANCA, MOTIVOS_BAIXA, PAGAMENTOS, SITUACOES, TIPOS_DOC, UNIDADES_MEDIDA, TIPOS_VEICULO, VINCULACOES } from "./dominios.ts";
import { LAYOUT_2026 } from "./layout-2026.ts";

describe("domínios do SIM", () => {
  it("cada lista de tela tem os mesmos códigos do layout", () => {
    const listas = [
      ["989", "tipo_combustivel", COMBUSTIVEIS], ["989", "tipo_veiculo", TIPOS_VEICULO], ["989", "vinculacao", VINCULACOES],
      ["989", "situacao", SITUACOES], ["989", "tipo_doc_proprietario", TIPOS_DOC], ["992", "finalidade", FINALIDADES],
      ["993", "motivo", MOTIVOS_BAIXA], ["990", "forma_cobranca", FORMAS_COBRANCA],
      ["994", "combustivel", COMBUSTIVEIS_994], ["994", "unidade_medida", UNIDADES_MEDIDA], ["994", "tipo_pagamento", PAGAMENTOS],
    ] as const;
    for (const [tabela, nome, lista] of listas) {
      const campo = LAYOUT_2026.tabelas[tabela].campos.find((c) => c.nome === nome)!;
      expect(Object.keys(lista).sort(), `${tabela} ${nome}`).toEqual([...campo.dominio!].sort());
    }
  });
});
