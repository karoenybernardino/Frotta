import { describe, expect, it } from "vitest";
import { mapearEstrutura } from "./tce";

const orgao = (codigo_orgao: string, codigo_tipo_unidade: string) => ({ codigo_orgao, codigo_tipo_unidade, nome_orgao: `ÓRGÃO  ${codigo_orgao}` });
const ORGAOS = [orgao("01", "02"), orgao("02", "01"), orgao("99", "99"), orgao("AA", "00")];
const UNIDADES = ["01", "02"].map((codigo_orgao) => ({ codigo_orgao, codigo_unidade_orcamentaria: "01  ", nome_unidade: "Unidade", tipo_administracao_unidade: "D" }));

describe("estrutura do TCE-CE", () => {
  it("separa Prefeitura de Câmara e tira reserva e município", () => {
    expect(mapearEstrutura(ORGAOS, UNIDADES, "P").map((o) => o.codigo)).toEqual(["02"]);
    expect(mapearEstrutura(ORGAOS, UNIDADES, "C")).toEqual([
      { codigo: "01", nome: "ÓRGÃO 01", unidades: [{ codigo: "01", nome: "Unidade", tipo_adm: "D" }] },
    ]);
  });
});
