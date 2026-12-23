import { describe, expect, it } from "vitest";
import { pendencias, secoes, versaoTermos, vigente, type Entidade } from "./politica";

const empresa = { razao: "Empresa Fictícia", cnpj: "00.000.000/0001-00", email: "privacidade@exemplo.test" };
const entidade: Entidade = { nome: "Prefeitura Fictícia", cnpj: "00000000000100", escolar: false, encarregado: { nome: "Pessoa Fictícia", email: "dpo@exemplo.test", telefone: "88 3000-0000" } };
const texto = (e: Entidade | null) => JSON.stringify(secoes(empresa, e));

describe("política de privacidade", () => {
  it("só vale com os dados da empresa e o encarregado", () => {
    expect(vigente(empresa, entidade)).toBe(true);
    expect(vigente({ ...empresa, cnpj: "" }, entidade)).toBe(false);
    expect(vigente(empresa, { ...entidade, encarregado: null })).toBe(false);
    expect(vigente(empresa, null)).toBe(false);
    expect(pendencias({ razao: "", cnpj: "", email: "" }, { ...entidade, encarregado: null })).toHaveLength(2);
  });
  it("os Termos só viram 1.0 com os dados da empresa", () => {
    expect(versaoTermos(empresa)).toBe("1.0");
    expect(versaoTermos({ ...empresa, email: "" })).toBe("0.1");
  });
  it("aluno e paciente só aparecem com o módulo ligado", () => {
    expect(texto(entidade)).not.toContain("Aluno do transporte");
    expect(texto(null)).not.toContain("Código do paciente");
    expect(texto({ ...entidade, escolar: true })).toContain("Aluno do transporte");
    expect(texto({ ...entidade, escolar: true })).toContain("Código do paciente");
  });
  it("não publica frase que o sistema ainda não cumpre, nem pede consentimento", () => {
    for (const frase of ["Fora da viagem: nada", "antes de a mudança valer", "Aceito", "autorizo"]) expect(texto({ ...entidade, escolar: true })).not.toContain(frase);
  });
});
