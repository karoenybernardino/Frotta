import { describe, expect, it } from "vitest";
import { PAPEIS } from "@/lib/cadastro/regras";
import { achar, licoesDe, TRILHAS, trilhasDe } from "./trilhas";

describe("trilhas de treinamento", () => {
  it("os códigos das lições são únicos e aceitos pelo banco", () => {
    const todos = TRILHAS.flatMap(licoesDe).map((l) => l.id);
    expect(new Set(todos).size).toBe(todos.length);
    for (const id of todos) expect(id).toMatch(/^[a-z0-9-]{3,60}$/);
  });
  it("toda trilha tem lições com passos", () => {
    for (const t of TRILHAS) {
      expect(licoesDe(t).length).toBeGreaterThan(0);
      for (const l of licoesDe(t)) expect(l.passos.length).toBeGreaterThan(0);
    }
  });
  it("todo papel de servidor recebe ao menos uma trilha (posto e oficina são de fora)", () => {
    for (const p of Object.keys(PAPEIS).filter((x) => x !== "posto" && x !== "oficina")) expect(trilhasDe([p]).length, p).toBeGreaterThan(0);
  });
  it("quem acumula papéis recebe cada trilha uma vez", () => {
    expect(trilhasDe(["gestor_geral", "administrador", "motorista"]).map((t) => t.id)).toEqual(["gestor", "motorista"]);
  });
  it("trilha desconhecida não existe", () => {
    expect(achar("x")).toBeUndefined();
    expect(achar("fiscal")?.perfil).toBe("Fiscal do contrato");
  });
});
