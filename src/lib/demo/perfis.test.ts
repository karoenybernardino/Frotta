import { describe, expect, test } from "vitest";
import { perfilLiberado, PERFIS_DEMO } from "./perfis";

describe("demonstração", () => {
  test("só libera perfil com a chave ligada", () => {
    expect(perfilLiberado("gestor_geral", undefined)).toBeNull();
    expect(perfilLiberado("gestor_geral", "0")).toBeNull();
    expect(perfilLiberado("gestor_geral", "1")).toBe(PERFIS_DEMO.gestor_geral);
  });

  test("recusa perfil fora da lista", () => {
    for (const papel of ["administrador", "posto", "toString", "__proto__", ""]) expect(perfilLiberado(papel, "1")).toBeNull();
  });
});
