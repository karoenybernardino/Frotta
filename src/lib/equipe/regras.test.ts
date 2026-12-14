import { describe, expect, it } from "vitest";
import {
  aplicarTipo,
  csv,
  esquemaCliente,
  esquemaFiltrosRegistros,
  esquemaModulos,
  esquemaNovoAcesso,
  esquemaPessoaEquipe,
  pode,
  tipoDoRegistro,
  veClientes,
} from "./regras";

const cliente = {
  tipo: "P",
  nome: "Prefeitura Fictícia",
  cnpj: "00.000.000/0001-91",
  municipio_codigo: "999",
  municipio_nome: "Município Fictício",
  sigla: "fic",
  habitantes: "28.400",
  endereco: "Rua Fictícia, 1",
  telefone: "(88) 0000-0000",
  gestor: "Gestor Fictício, Prefeito",
  numero: "1/2026",
  processo: "Dispensa 1/2026",
  inicio: "2026-01-01",
  fim: "2026-12-31",
  valor_mensal: "1.890,50",
  fiscal: "Fiscal Fictício, Portaria 1/2026",
  modulos: ["combustivel"],
  admin_nome: "Primeiro Administrador",
};

describe("cadastro de cliente", () => {
  it("normaliza CNPJ, sigla, valor e habitantes", () => {
    const d = esquemaCliente.parse(cliente);
    expect(d).toMatchObject({ cnpj: "00000000000191", sigla: "FIC", valor_mensal: "1890.50", habitantes: 28400 });
  });

  it("aceita habitantes em branco", () => {
    expect(esquemaCliente.parse({ ...cliente, habitantes: "" }).habitantes).toBeNull();
  });

  it.each([
    [{ cnpj: "123" }, "O CNPJ tem 14 números."],
    [{ sigla: "FRT" }, "FRT é a sigla da equipe FROTTA."],
    [{ fim: "2025-01-01" }, "O fim do contrato precisa ser depois do início."],
    [{ valor_mensal: "0" }, "Informe um valor maior que zero."],
    [{ municipio_codigo: "1" }, "O código do município no TCE-CE tem 3 números."],
  ])("recusa %o", (troca, mensagem) => {
    const r = esquemaCliente.safeParse({ ...cliente, ...troca });
    expect(r.error?.issues[0]?.message).toBe(mensagem);
  });

  it("módulos pedem motivo", () => {
    expect(esquemaModulos.safeParse({ id: crypto.randomUUID(), modulos: [], motivo: "" }).success).toBe(false);
  });
});

describe("papéis da equipe (quadro E08)", () => {
  it("segue a tabela", () => {
    expect(pode("implantacao", "clientes")).toBe(true);
    expect(pode("implantacao", "suspender")).toBe(false);
    expect(pode("suporte", "modulos")).toBe(false);
    expect(pode("administrador", "equipe")).toBe(true);
    expect(pode("implantacao", "equipe")).toBe(false);
  });
});

describe("quem vê dado de cliente", () => {
  it("é marcado por pessoa; o administrador sempre vê", () => {
    expect(veClientes("administrador", false)).toBe(true);
    expect(veClientes("suporte", false)).toBe(false);
    expect(veClientes("financeiro", true)).toBe(true);
    expect(esquemaPessoaEquipe.parse({ nome: "Pessoa", papel: "suporte" }).ve_clientes).toBe(false);
    expect(esquemaPessoaEquipe.parse({ nome: "Pessoa", papel: "suporte", ve_clientes: "on" }).ve_clientes).toBe(true);
  });
});

describe("novo acesso do administrador do cliente", () => {
  it("exige o motivo por escrito", () => {
    const id = crypto.randomUUID();
    expect(esquemaNovoAcesso.safeParse({ id }).success).toBe(false);
    expect(esquemaNovoAcesso.safeParse({ id, motivo: "  " }).success).toBe(false);
    expect(esquemaNovoAcesso.safeParse({ id, motivo: "a".repeat(301) }).success).toBe(false);
    expect(esquemaNovoAcesso.parse({ id, motivo: " senha esquecida " })).toEqual({ id, motivo: "senha esquecida", zerarFator: false });
  });
});

describe("registros", () => {
  it("classifica cada registro", () => {
    expect(tipoDoRegistro({ acao: "suporte.consulta", alvo_tabela: null })).toBe("Acesso ao ambiente");
    expect(tipoDoRegistro({ acao: "entidade_modulos.insert", alvo_tabela: "entidade_modulos" })).toBe("Módulos");
    expect(tipoDoRegistro({ acao: "entidade.situacao", alvo_tabela: "entidades" })).toBe("Contrato");
    expect(tipoDoRegistro({ acao: "usuarios.insert", alvo_tabela: "usuarios" })).toBe("Usuários");
    expect(tipoDoRegistro({ acao: "sessao.entrada", alvo_tabela: null })).toBe("Sessão");
  });

  it("filtro inválido vira vazio", () => {
    expect(esquemaFiltrosRegistros.parse({ tipo: "x", cliente: "y", pagina: "-1" })).toEqual({ tipo: undefined, cliente: undefined, pagina: 1 });
  });

  it("filtra por tipo na consulta", () => {
    const chamadas: string[] = [];
    const consulta = { in: (c: string, v: string[]) => (chamadas.push(`${c} in ${v.join(",")}`), consulta), like: (c: string, v: string) => (chamadas.push(`${c} like ${v}`), consulta) };
    aplicarTipo(consulta, "modulos");
    aplicarTipo(consulta, "sessao");
    expect(chamadas).toEqual(["alvo_tabela in entidade_modulos", "acao like sessao.%"]);
  });

  it("CSV neutraliza fórmula e protege aspas", () => {
    expect(csv([["Quem", "O que"], ["=1+1", 'disse "oi"; saiu']])).toBe('﻿"Quem";"O que"\r\n"\'=1+1";"disse ""oi""; saiu"\r\n');
  });
});
