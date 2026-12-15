// @vitest-environment node
import { describe, expect, it } from "vitest";
import { conferirFrota, montarFrota, type AbastecimentoSim, type BaixaSim, type DestinacaoSim, type FrotaSim, type VeiculoSim } from "./frota.ts";

const veiculo = (id: string, renavam: string, extra: Partial<VeiculoSim> = {}): VeiculoSim => ({
  id, renavam, placa: "ABC1D23", chassi: "9BWZZZ377VT004251", marca: "Fiat", modelo: "Ducato", cor: "Branca",
  ano_fabricacao: 2024, ano_modelo: 2025, combustivel: "D", tipo_veiculo: "C", tipo_doc_proprietario: "1",
  doc_proprietario: "00000000000191", nome_proprietario: "Município Fictício", cidade_emplacamento: "Cidade Fictícia",
  uf_emplacamento: "CE", vinculacao: "P", tombo: "004812", odometro: 10, data_entrada: "2026-03-02", ja_no_sim: false,
  ...extra,
});
const destinacao = (id: string, veiculo_id: string, extra: Partial<DestinacaoSim> = {}): DestinacaoSim => ({
  id, veiculo_id, exercicio: 2026, orgao: "10", unidade: "1001", data_inclusao: "2026-03-03", odometro: 10,
  finalidade: "2", referencia: 202603, ja_no_sim: false, ...extra,
});
const baixa: BaixaSim = { destinacao_id: "d4", veiculo_id: "v4", data: "2026-03-20", motivo: "5", odometro: 120, ja_no_sim: false };

const frota: FrotaSim = {
  municipio: "002",
  veiculos: [
    veiculo("v1", "00000000001"),
    veiculo("v2", "00000000002", { vinculacao: "L", tombo: "" }),
    veiculo("v3", "00000000003", { vinculacao: "C", tombo: "" }),
    veiculo("v4", "00000000004", { ja_no_sim: true, data_entrada: "2025-01-01" }),
    veiculo("m1", "", { renavam: null }),
  ],
  destinacoes: [
    destinacao("d1", "v1"),
    destinacao("d2", "v2", { finalidade: "1" }),
    destinacao("d3", "v3", { finalidade: "8" }),
    destinacao("d4", "v4", { data_inclusao: "2026-01-02", referencia: 202601, ja_no_sim: true }),
    destinacao("dm", "m1"),
  ],
  baixas: [baixa],
  locacoes: [{ veiculo_id: "v2", cpf_gestor: "11111111111", numero: "021/2026", data_contrato: "2026-03-01", tipo_doc_locador: "1",
    doc_locador: "00000000000272", nome_locador: "Locadora Fictícia", forma_cobranca: "2", custo_unitario: "9800.00",
    inclui_manutencao: true, inclui_motorista: false, inclui_combustivel: false, ja_no_sim: false }],
  cessoes: [{ veiculo_id: "v3", numero: "014/2026", data_termo: "2026-03-01", municipio_cedente: "", inicio: "2026-03-01",
    fim_previsto: "2027-03-01", cpf_cessionario: "11111111111", nome_cessionario: "Pessoa Fictícia", objeto: "Cessão fictícia", ja_no_sim: false }],
};

describe("frota para o SIM", () => {
  it("uma frota fictícia gera 989 a 993 sem erro", () => {
    const r = conferirFrota(frota, "202603", "P");
    expect(r.erros).toEqual([]);
    expect(r.resumo.map((x) => [x.tabela, x.registros])).toEqual([["989", 3], ["990", 1], ["991", 1], ["992", 3], ["993", 1]]);
    expect(r.zip.length).toBeGreaterThan(0);
  });

  it("completa o tombo, deriva a situação e deixa a máquina de fora", () => {
    const { lote, estado } = montarFrota(frota, "202603");
    expect(lote["989"]![0]!.tombo).toBe("00000000000000004812");
    expect(lote["989"]!.map((r) => r.situacao)).toEqual(["1", "1", "3"]);
    expect(estado.veiculos).toEqual([{ renavam: "00000000004", vinculacao: "P", situacao: "5" }]);
  });

  it("no mês seguinte nada é reenviado", () => {
    const r = conferirFrota(frota, "202604", "P");
    expect(r.resumo).toEqual([]);
    expect(r.erros).toEqual([]);
  });

  it("a virada de janeiro reenvia só a 992", () => {
    const virada = destinacao("d1b", "v1", { exercicio: 2027, odometro: 900, referencia: 202701 });
    const r = conferirFrota({ ...frota, destinacoes: [...frota.destinacoes, virada] }, "202701", "P");
    expect(r.erros).toEqual([]);
    expect(r.resumo.map((x) => [x.tabela, x.registros])).toEqual([["992", 1]]);
  });

  it("veículo novo sem destinação aparece como erro dele", () => {
    const r = conferirFrota({ ...frota, destinacoes: frota.destinacoes.slice(1) }, "202603", "P");
    expect(r.errosPorVeiculo.get("v1")?.map((e) => e.codigo)).toEqual(["DESTINACAO_OBRIGATORIA"]);
  });

  const abastecimento = (id: string, data: string, odometro: number, extra: Partial<AbastecimentoSim> = {}): AbastecimentoSim => ({
    id, veiculo_id: "v1", destinacao_id: "d1", data, odometro, combustivel: "D", unidade_medida: "1", quantidade: "50.000",
    preco_unitario: "6.12", valor_total: "306.00", tipo_pagamento: "1", tipo_doc_fornecedor: "1", doc_fornecedor: "00000000000191",
    nome_fornecedor: "Posto Fictício", cpf_responsavel: "52998224725", nome_responsavel: "Servidor Fictício", ja_no_sim: false, ...extra,
  });

  it("os abastecimentos do mês geram a 994 sem erro, com órgão e unidade da destinação", () => {
    const f = { ...frota, abastecimentos: [abastecimento("a1", "2026-03-10", 100), abastecimento("a2", "2026-03-20", 400)] };
    const r = conferirFrota(f, "202603", "P");
    expect(r.erros).toEqual([]);
    expect(r.resumo.find((x) => x.tabela === "994")?.registros).toBe(2);
    expect(r.lote["994"]![0]).toMatchObject({ exercicio: "202600", orgao: "10", unidade: "1001", data_inclusao: "20260303", renavam: "00000000001" });
  });

  it("o abastecimento do mês seguinte guarda o último hodômetro e a trava vale entre os meses", () => {
    const antes = abastecimento("a1", "2026-03-10", 500, { ja_no_sim: true });
    const ok = conferirFrota({ ...frota, abastecimentos: [antes, abastecimento("a2", "2026-04-02", 500)] }, "202604", "P");
    expect(ok.erros).toEqual([]);
    const menor = conferirFrota({ ...frota, abastecimentos: [antes, abastecimento("a2", "2026-04-02", 499)] }, "202604", "P");
    expect(menor.errosPorAbastecimento.get("a2")?.map((e) => e.codigo)).toEqual(["ODOMETRO_MENOR"]);
  });

  it("total que não bate vira erro do lançamento; cancelado nem entra (quem monta já tira)", () => {
    const f = { ...frota, abastecimentos: [abastecimento("a1", "2026-03-10", 100, { valor_total: "400.00" })] };
    expect(conferirFrota(f, "202603", "P").errosPorAbastecimento.get("a1")?.map((e) => e.codigo)).toEqual(["TOTAL"]);
  });
});
