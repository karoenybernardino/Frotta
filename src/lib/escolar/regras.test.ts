import { describe, expect, it } from "vitest";
import { esquemaAluno, esquemaRota, esquemaTfd, porAluno, resumoEscolar, type CustoRota } from "./regras";

const rota = (nome: string, alunos: number, custo: number): CustoRota => ({ rota_id: nome, rota: nome, escola: "E", fonte: "pnate", alunos, km: 0, custo });

describe("transporte escolar", () => {
  it("soma sem erro de centavo e acha a rota mais cara por aluno", () => {
    const r = resumoEscolar([rota("A", 10, 0.1), rota("B", 1, 0.2), rota("C", 0, 100)]);
    expect([r.custo, r.alunos, r.maisCara]).toEqual([100.3, 11, "B"]);
  });

  it("sem aluno é sem dado, nunca zero", () => {
    expect(porAluno(rota("A", 0, 100))).toBeNull();
    expect(resumoEscolar([]).porAluno).toBeNull();
  });

  it("exige duas paradas e nome com sobrenome", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const base = { unidade_id: id, nome: "Rota", escola: "Escola", turno: "manha", veiculo_id: id, condutor_id: id, km_dia: "40", fonte: "fundeb" };
    expect(esquemaRota.safeParse({ ...base, paradas: "Uma\n\n" }).success).toBe(false);
    expect(esquemaRota.parse({ ...base, paradas: "Uma\nDuas" }).paradas).toEqual(["Uma", "Duas"]);
    expect(esquemaAluno.safeParse({ rota_id: id, nome: "Só", serie: "1º ano", parada: "Uma" }).success).toBe(false);
  });

  it("no TFD, junta código repetido e recusa CPF ou nome", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const base = { unidade_id: id, veiculo_id: id, data: "2030-01-01", hora: "08:00", destino: "Cidade", unidade_saude: "Hospital", acompanhantes: "1" };
    expect(esquemaTfd.parse({ ...base, codigos: "a1\nA1 \n\nB-2" }).codigos).toEqual(["A1", "B-2"]);
    for (const codigos of ["52998224725", "Maria Silva", ""]) expect(esquemaTfd.safeParse({ ...base, codigos }).success, codigos).toBe(false);
  });
});
