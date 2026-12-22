import { describe, expect, it } from "vitest";
import { chaveDaFila, limparFilas, limpezaEmAlerta } from "./posicoes";

const deposito = (inicial: Record<string, string>): Storage => {
  const m = new Map(Object.entries(inicial));
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
};
const chaves = (s: Storage) => Array.from({ length: s.length }, (_, i) => s.key(i)).sort();

describe("fila de posições no aparelho", () => {
  it("separa por pessoa e por viagem", () => {
    expect(chaveDaFila("ana", "t1")).not.toBe(chaveDaFila("bia", "t1"));
    expect(chaveDaFila("ana", "t1")).not.toBe(chaveDaFila("ana", "t2"));
  });
  it("outro motorista no mesmo aparelho apaga a fila anterior, inclusive a antiga de chave única", () => {
    const atual = chaveDaFila("bia", "t2");
    const s = deposito({ "frotta.posicoes": "[1]", [chaveDaFila("ana", "t1")]: "[2]", [atual]: "[3]", "frotta.tema": "claro" });
    limparFilas(s, atual);
    expect(chaves(s)).toEqual([atual, "frotta.tema"].sort());
  });
  it("sem viagem ou na saída da pessoa, não sobra fila", () => {
    const s = deposito({ [chaveDaFila("ana", "t1")]: "[1]", "frotta.tema": "claro" });
    limparFilas(s);
    expect(chaves(s)).toEqual(["frotta.tema"]);
  });
});

describe("alerta da limpeza", () => {
  const agora = Date.parse("2027-01-10T12:00:00Z");
  it("alerta se nunca rodou, falhou ou passou de 48 horas", () => {
    expect(limpezaEmAlerta(undefined, agora)).toBe(true);
    expect(limpezaEmAlerta({ executada_em: "2027-01-10T03:15:00Z", ok: false }, agora)).toBe(true);
    expect(limpezaEmAlerta({ executada_em: "2027-01-08T11:00:00Z", ok: true }, agora)).toBe(true);
    expect(limpezaEmAlerta({ executada_em: "2027-01-10T03:15:00Z", ok: true }, agora)).toBe(false);
  });
});
