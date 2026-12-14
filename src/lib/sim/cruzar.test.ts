// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cruzar, type Estado, type Lote } from "./cruzar.ts";
import type { Registro } from "./tipos.ts";

// Dados fictícios. Só os campos que as regras usam.
const R1 = "11111111111";
const R2 = "22222222222";
const DEST = { exercicio: "202600", orgao: "01", unidade: "0101", data_inclusao: "20260105" };

const veiculo = (renavam: string, o: Registro = {}): Registro => ({
  renavam,
  vinculacao: "P",
  situacao: "1",
  tombo: "00000000000000000001",
  ...o,
});
const destinacao = (renavam: string, o: Registro = {}): Registro => ({ ...DEST, renavam, finalidade: "3", ...o });
const abastecimento = (renavam: string, data: string, odometro: string, o: Registro = {}): Registro => ({
  ...DEST,
  renavam,
  data_abastecimento: data,
  odometro,
  quantidade: "50.000",
  preco_unitario: "6.12",
  valor_total: "306.00",
  ...o,
});
const baixa = (renavam: string, o: Registro = {}): Registro => ({ ...DEST, renavam, data_baixa: "20260120", motivo: "5", ...o });
const manutencao = (renavam: string, o: Registro = {}): Registro => ({
  ...DEST,
  renavam,
  numero_os: "OS1",
  data_os: "20260110",
  data_empenho: "20260108",
  ...o,
});

const vazio = (o: Partial<Estado> = {}): Estado => ({
  veiculos: [],
  destinacoes: [],
  ultimoOdometro: {},
  trocasDePainel: [],
  contratos990: [],
  termos991: [],
  ...o,
});

/** Veículo R1 já enviado antes, próprio, com destinação aberta desde 05/01. */
const comR1 = (o: Partial<Estado> = {}): Estado =>
  vazio({
    veiculos: [{ renavam: R1, vinculacao: "P", situacao: "1" }],
    destinacoes: [{ ...DEST, renavam: R1, finalidade: "3" }],
    ...o,
  });

const codigos = (lote: Lote, estado: Estado) => cruzar(lote, estado).map((e) => e.codigo);

describe("cruzar", () => {
  it("lote coerente não tem erro", () => {
    const lote: Lote = {
      "989": [veiculo(R2)],
      "992": [destinacao(R2)],
      "994": [abastecimento(R1, "20260110", "45210"), abastecimento(R2, "20260111", "100")],
      "995": [manutencao(R1)],
    };
    expect(cruzar(lote, comR1())).toEqual([]);
  });

  it("VEICULO_INEXISTENTE: 990 a 995 só citam veículo do 989 do lote ou já enviado", () => {
    expect(codigos({ "994": [abastecimento(R2, "20260110", "1")] }, comR1())).toContain("VEICULO_INEXISTENTE");
    expect(codigos({ "994": [abastecimento(R1, "20260110", "1")] }, comR1())).not.toContain("VEICULO_INEXISTENTE");
  });

  it("VEICULO_REPETIDO: 989 não repete RENAVAM do lote nem do que já foi enviado", () => {
    expect(codigos({ "989": [veiculo(R1)], "992": [destinacao(R1)] }, comR1())).toContain("VEICULO_REPETIDO");
    const erros = cruzar({ "989": [veiculo(R2), veiculo(R2)], "992": [destinacao(R2)] }, vazio());
    expect(erros.filter((e) => e.codigo === "VEICULO_REPETIDO")).toMatchObject([{ tabela: "989", linha: 2 }]);
    expect(codigos({ "989": [veiculo(R2)], "992": [destinacao(R2)] }, comR1())).toEqual([]);
  });

  it("CHAVE_REPETIDA: 994 mesmo veículo, dia e hodômetro, inclusive depois de normalizar", () => {
    const erros = cruzar(
      { "994": [abastecimento(R1, "20260110", "45210"), abastecimento(R1, "20260110", "045210")] },
      comR1(),
    );
    const repetida = erros.find((e) => e.codigo === "CHAVE_REPETIDA");
    expect(repetida).toMatchObject({ tabela: "994", linha: 2 });
    expect(repetida?.mensagem).toContain("linhas 1 e 2");
    expect(codigos({ "994": [abastecimento(R1, "20260110", "45210"), abastecimento(R1, "20260110", "45300")] }, comR1())).toEqual([]);
  });

  it("CHAVE_REPETIDA: 995 mesmo veículo e número de OS", () => {
    expect(codigos({ "995": [manutencao(R1), manutencao(R1, { numero_os: " os1 " })] }, comR1())).toContain("CHAVE_REPETIDA");
    expect(codigos({ "995": [manutencao(R1), manutencao(R1, { numero_os: "OS2" })] }, comR1())).toEqual([]);
  });

  it("SEM_DESTINACAO: chave igual, válida na data e sem baixa anterior", () => {
    expect(codigos({ "994": [abastecimento(R1, "20260110", "1", { unidade: "0102" })] }, comR1())).toContain("SEM_DESTINACAO");
    expect(codigos({ "994": [abastecimento(R1, "20260104", "1")] }, comR1())).toContain("SEM_DESTINACAO");
    const baixada = comR1({ destinacoes: [{ ...DEST, renavam: R1, finalidade: "3", data_baixa: "20260109" }] });
    expect(codigos({ "994": [abastecimento(R1, "20260110", "1")] }, baixada)).toContain("SEM_DESTINACAO");
    expect(codigos({ "994": [abastecimento(R1, "20260109", "1")] }, baixada)).toEqual([]);
    expect(codigos({ "993": [baixa(R1, { data_baixa: "20260109" })], "994": [abastecimento(R1, "20260110", "1")] }, comR1())).toContain(
      "SEM_DESTINACAO",
    );
    expect(codigos({ "995": [manutencao(R1, { orgao: "02" })] }, comR1())).toContain("SEM_DESTINACAO");
    expect(codigos({ "993": [baixa(R1, { orgao: "02" })] }, comR1())).toContain("SEM_DESTINACAO");
  });

  it("DESTINACAO_OBRIGATORIA: situação 1, 3 ou 4 com 992; situação 2 sem 992", () => {
    expect(codigos({ "989": [veiculo(R2)] }, vazio())).toContain("DESTINACAO_OBRIGATORIA");
    expect(codigos({ "989": [veiculo(R2, { situacao: "2" })], "992": [destinacao(R2)] }, vazio())).toContain("DESTINACAO_OBRIGATORIA");
    expect(codigos({ "989": [veiculo(R2, { situacao: "2" })] }, vazio())).toEqual([]);
  });

  it("FINALIDADE: em uso 0 a 7, ocioso 8, sucata 9 (só contra o 989 do lote)", () => {
    expect(codigos({ "989": [veiculo(R2)], "992": [destinacao(R2, { finalidade: "8" })] }, vazio())).toContain("FINALIDADE");
    expect(codigos({ "989": [veiculo(R2, { situacao: "3" })], "992": [destinacao(R2, { finalidade: "3" })] }, vazio())).toContain(
      "FINALIDADE",
    );
    expect(codigos({ "989": [veiculo(R2, { situacao: "4" })], "992": [destinacao(R2, { finalidade: "9" })] }, vazio())).toEqual([]);
    expect(codigos({ "989": [veiculo(R2)], "992": [destinacao(R2, { finalidade: "0" })] }, vazio())).toEqual([]);
    expect(codigos({ "992": [destinacao(R1, { finalidade: "8" })] }, comR1())).toEqual([]);
  });

  it("LOCADO_SEM_990: locado precisa de contrato no lote ou já enviado", () => {
    const locado = veiculo(R2, { vinculacao: "L", tombo: "" });
    expect(codigos({ "989": [locado], "992": [destinacao(R2)] }, vazio())).toContain("LOCADO_SEM_990");
    expect(codigos({ "989": [locado], "990": [{ renavam: R2 }], "992": [destinacao(R2)] }, vazio())).toEqual([]);
    expect(codigos({ "989": [locado], "992": [destinacao(R2)] }, vazio({ contratos990: [R2] }))).toEqual([]);
  });

  it("CEDIDO_SEM_991: cedido precisa de termo no lote ou já enviado", () => {
    const cedido = veiculo(R2, { vinculacao: "C", tombo: "" });
    expect(codigos({ "989": [cedido], "992": [destinacao(R2)] }, vazio())).toContain("CEDIDO_SEM_991");
    expect(codigos({ "989": [cedido], "991": [{ renavam: R2 }], "992": [destinacao(R2)] }, vazio())).toEqual([]);
    expect(codigos({ "989": [cedido], "992": [destinacao(R2)] }, vazio({ termos991: [R2] }))).toEqual([]);
  });

  it("MOTIVO_VINCULACAO: 1 só locado, 4 só cedido, 5 e 6 só próprio", () => {
    expect(codigos({ "993": [baixa(R1, { motivo: "1" })] }, comR1())).toContain("MOTIVO_VINCULACAO");
    expect(codigos({ "993": [baixa(R1, { motivo: "4" })] }, comR1())).toContain("MOTIVO_VINCULACAO");
    expect(codigos({ "993": [baixa(R1, { motivo: "6" })] }, comR1())).toEqual([]);
    const locado = comR1({ veiculos: [{ renavam: R1, vinculacao: "L", situacao: "1" }] });
    expect(codigos({ "993": [baixa(R1, { motivo: "1" })] }, locado)).toEqual([]);
    expect(codigos({ "993": [baixa(R1, { motivo: "5" })] }, locado)).toContain("MOTIVO_VINCULACAO");
  });

  it("TOMBO: próprio com 20 posições; locado e cedido vazio", () => {
    expect(codigos({ "989": [veiculo(R2, { tombo: "" })], "992": [destinacao(R2)] }, vazio())).toContain("TOMBO");
    expect(codigos({ "989": [veiculo(R2, { tombo: "123" })], "992": [destinacao(R2)] }, vazio())).toContain("TOMBO");
    const locado = veiculo(R2, { vinculacao: "L", tombo: "00000000000000000001" });
    expect(codigos({ "989": [locado], "990": [{ renavam: R2 }], "992": [destinacao(R2)] }, vazio())).toContain("TOMBO");
  });

  it("BAIXA_SEM_NOVA: motivo 2 ou 3 pede 992 nova do veículo na data ou depois", () => {
    expect(codigos({ "993": [baixa(R1, { motivo: "2" })] }, comR1())).toContain("BAIXA_SEM_NOVA");
    const antes = destinacao(R1, { unidade: "0102", data_inclusao: "20260119" });
    expect(codigos({ "992": [antes], "993": [baixa(R1, { motivo: "3" })] }, comR1())).toContain("BAIXA_SEM_NOVA");
    const nova = destinacao(R1, { unidade: "0102", data_inclusao: "20260120" });
    expect(codigos({ "992": [nova], "993": [baixa(R1, { motivo: "3" })] }, comR1())).toEqual([]);
  });

  it("EMPENHO_POSTERIOR: empenho não pode ser depois da OS", () => {
    expect(codigos({ "995": [manutencao(R1, { data_empenho: "20260111" })] }, comR1())).toContain("EMPENHO_POSTERIOR");
    expect(codigos({ "995": [manutencao(R1, { data_empenho: "20260110" })] }, comR1())).toEqual([]);
  });

  describe("ODOMETRO_MENOR", () => {
    it("acusa hodômetro menor que o anterior do mesmo veículo", () => {
      const erros = cruzar({ "994": [abastecimento(R1, "20260110", "500"), abastecimento(R1, "20260112", "400")] }, comR1());
      expect(erros).toMatchObject([{ codigo: "ODOMETRO_MENOR", tabela: "994", linha: 2, campo: "odometro" }]);
    });

    it("na virada do mês compara com o último já enviado", () => {
      const estado = comR1({ ultimoOdometro: { [R1]: { data: "20251230", odometro: "45000" } } });
      expect(codigos({ "994": [abastecimento(R1, "20260110", "44000")] }, estado)).toEqual(["ODOMETRO_MENOR"]);
      expect(codigos({ "994": [abastecimento(R1, "20260110", "45100")] }, estado)).toEqual([]);
    });

    it("recomeça depois da troca de painel", () => {
      const estado = comR1({
        ultimoOdometro: { [R1]: { data: "20251230", odometro: "45000" } },
        trocasDePainel: [{ renavam: R1, data: "20260111" }],
      });
      const lote = { "994": [abastecimento(R1, "20260110", "45100"), abastecimento(R1, "20260112", "15")] };
      expect(codigos(lote, estado)).toEqual([]);
      expect(codigos({ "994": [abastecimento(R1, "20260110", "15")] }, estado)).toEqual(["ODOMETRO_MENOR"]);
    });

    it("dois no mesmo dia em ordem invertida não é erro", () => {
      const lote = { "994": [abastecimento(R1, "20260110", "600"), abastecimento(R1, "20260110", "500")] };
      expect(codigos(lote, comR1())).toEqual([]);
    });

    it("não mistura veículos", () => {
      const lote: Lote = {
        "989": [veiculo(R2)],
        "992": [destinacao(R2)],
        "994": [abastecimento(R1, "20260110", "900"), abastecimento(R2, "20260111", "100")],
      };
      expect(codigos(lote, comR1())).toEqual([]);
    });
  });

  it("TOTAL: quantidade × preço bate com o total, com a folga do preço de 3 casas", () => {
    // 40.123 L × 6.589 (posto) = 264.37; preço arredondado 6.59 dá 264.41. Diferença dentro da folga.
    expect(codigos({ "994": [abastecimento(R1, "20260110", "1", { quantidade: "40.123", preco_unitario: "6.59", valor_total: "264.37" })] }, comR1())).toEqual([]);
    expect(codigos({ "994": [abastecimento(R1, "20260110", "1", { valor_total: "307.00" })] }, comR1())).toEqual(["TOTAL"]);
    // folga de 50 L: 50 × 0,005 + 0,01 = 0,26
    expect(codigos({ "994": [abastecimento(R1, "20260110", "1", { valor_total: "305.73" })] }, comR1())).toEqual(["TOTAL"]);
    expect(codigos({ "994": [abastecimento(R1, "20260110", "1", { valor_total: "305.74" })] }, comR1())).toEqual([]);
  });

  it("mensagem não leva CPF", () => {
    const lote = { "994": [abastecimento(R2, "20260110", "1", { cpf_responsavel: "98765432100" })] };
    for (const e of cruzar(lote, comR1())) expect(e.mensagem).not.toContain("98765432100");
  });

  it("6.000 abastecimentos terminam em menos de 2 segundos", () => {
    const veiculos = Array.from({ length: 200 }, (_, i) => String(10000000000 + i));
    const estado = vazio({
      veiculos: veiculos.map((renavam) => ({ renavam, vinculacao: "P" as const, situacao: "1" })),
      destinacoes: veiculos.map((renavam) => ({ ...DEST, renavam, finalidade: "3" })),
    });
    const lote = {
      "994": Array.from({ length: 6000 }, (_, i) =>
        abastecimento(veiculos[i % 200] ?? R1, `202601${String(10 + (i % 20)).padStart(2, "0")}`, String(1000 + i)),
      ),
    };
    const inicio = performance.now();
    expect(cruzar(lote, estado)).toEqual([]);
    expect(performance.now() - inicio).toBeLessThan(2000);
  });
});
