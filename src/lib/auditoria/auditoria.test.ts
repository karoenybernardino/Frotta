import { describe, expect, it } from "vitest";
import {
  autor,
  dataHora,
  diferenca,
  esquemaFiltros,
  idsParaNomes,
  item,
  padraoAcao,
  padraoNome,
  rotuloAcao,
  type Registro,
} from "./auditoria";

const base: Registro = {
  id: 1,
  usuario_id: "u1",
  acao: "vinculos.insert",
  alvo_tabela: "vinculos",
  alvo_id: "v1",
  antes: null,
  depois: { id: "v1", entidade_id: "e1", usuario_id: "u2", unidade_id: null, papel: "gestor_geral", ativo: true },
  ip: null,
  criado_em: "2026-12-09T11:41:00Z",
};
const nomes = new Map([
  ["u1", "Pessoa Um"],
  ["u2", "Pessoa Dois"],
]);

describe("rótulos", () => {
  it("traduz a ação, de tabela ou de acesso", () => {
    expect(rotuloAcao("usuarios.insert")).toBe("Criou");
    expect(rotuloAcao("unidades.update")).toBe("Alterou");
    expect(rotuloAcao("sessao.entrada")).toBe("Entrou");
    expect(rotuloAcao("outra.coisa")).toBe("outra.coisa");
  });

  it("diz quem fez, mesmo sem nome", () => {
    expect(autor(base, nomes)).toBe("Pessoa Um");
    expect(autor({ usuario_id: "x", acao: "a" }, nomes)).toBe("Equipe FROTTA");
    expect(autor({ usuario_id: null, acao: "login.falha" }, nomes)).toBe("Não identificado");
    expect(autor({ usuario_id: null, acao: "unidades.insert" }, nomes)).toBe("Sistema");
  });

  it("descreve o item e junta os ids numa busca só", () => {
    expect(item(base, nomes)).toBe("Perfil de Pessoa Dois");
    expect(item({ ...base, alvo_tabela: null }, nomes)).toBe("Acesso ao sistema");
    expect(idsParaNomes([base, base])).toEqual({ usuarios: ["u1", "u2"], unidades: [] });
  });

  it("mostra a hora do Ceará", () => {
    expect(dataHora(base.criado_em)).toBe("09/12/2026 08:41");
  });
});

describe("o que mudou", () => {
  it("na inclusão mostra os campos preenchidos, sem os técnicos", () => {
    expect(diferenca(base, nomes)).toEqual([
      { campo: "Usuário", antes: "—", depois: "Pessoa Dois" },
      { campo: "Perfil", antes: "—", depois: "Gestor geral" },
      { campo: "Ativo", antes: "—", depois: "Sim" },
    ]);
  });

  it("na alteração mostra só o que mudou e nunca o CPF", () => {
    const r = { antes: { ativo: true, sigla: "TST", cpf: "1" }, depois: { ativo: false, sigla: "TST", cpf: "2" } };
    expect(diferenca(r, nomes)).toEqual([{ campo: "Ativo", antes: "Sim", depois: "Não" }]);
  });
});

describe("filtros", () => {
  it("descarta valor inválido da URL", () => {
    expect(esquemaFiltros.parse({ acao: "drop", nome: ["a", "b"], pagina: "-3" })).toEqual({
      acao: undefined,
      nome: "",
      pagina: 1,
    });
    expect(esquemaFiltros.parse({ acao: "update", nome: " Ana ", pagina: "2" })).toEqual({
      acao: "update",
      nome: "Ana",
      pagina: 2,
    });
  });

  it("monta os padrões de busca", () => {
    expect(padraoAcao("insert")).toBe("%.insert");
    expect(padraoAcao("sessao.saida")).toBe("sessao.saida");
    expect(padraoNome("50%_")).toBe("%50\\%\\_%");
  });
});
