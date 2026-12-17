import { describe, expect, it } from "vitest";
import { CHAVE_FILA, enfileirar, esquemaOcorrencia, lerFila, marcarRecusa, pendentes, remover, type Ocorrencia } from "./fila";

const armazem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const o = (chave: string): Ocorrencia => ({
  chave, veiculo: "00000000-0000-0000-0000-0000000000c1", tipo: "avaria", descricao: "Barulho no motor", ocorreu_em: "2026-12-20T14:00:00.000Z",
});
const K1 = "00000000-0000-0000-0000-0000000000a1";
const K2 = "00000000-0000-0000-0000-0000000000a2";

describe("fila sem internet", () => {
  it("guarda na ordem e não repete a mesma chave", () => {
    const a = armazem();
    enfileirar(a, o(K1));
    enfileirar(a, o(K2));
    enfileirar(a, o(K1));
    expect(lerFila(a).map((x) => x.chave)).toEqual([K1, K2]);
  });
  it("guarda a hora real do fato, sem trocar pela do envio", () => {
    const a = armazem();
    enfileirar(a, o(K1));
    expect(lerFila(a)[0]?.ocorreu_em).toBe("2026-12-20T14:00:00.000Z");
  });
  it("remove o que chegou e separa o que o servidor recusou", () => {
    const a = armazem();
    enfileirar(a, o(K1));
    enfileirar(a, o(K2));
    marcarRecusa(a, K2, "Não há viagem sua com este veículo nesse horário.");
    expect(pendentes(a).map((x) => x.chave)).toEqual([K1]);
    remover(a, K1);
    expect(lerFila(a)).toHaveLength(1);
    expect(lerFila(a)[0]?.recusa).toContain("viagem");
  });
  it("ignora lixo no armazenamento", () => {
    const a = armazem();
    a.setItem(CHAVE_FILA, "não é json");
    expect(lerFila(a)).toEqual([]);
    a.setItem(CHAVE_FILA, JSON.stringify([{ chave: "x" }, o(K1)]));
    expect(lerFila(a)).toHaveLength(1);
  });
  it("o esquema recusa tipo fora da lista e descrição curta", () => {
    expect(esquemaOcorrencia.safeParse({ ...o(K1), tipo: "x" }).success).toBe(false);
    expect(esquemaOcorrencia.safeParse({ ...o(K1), descricao: "oi" }).success).toBe(false);
  });
});
