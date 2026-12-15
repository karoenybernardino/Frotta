import { describe, expect, it } from "vitest";
import { diasParaPrazo, esquemaEntrega, esquemaReabrir, listarErros, mesPedido, mesTerminou, nomeMes, resumoMudou, semPrefixo } from "./fechamento";

describe("mês do fechamento", () => {
  it("sem pedido, o mês passado; em janeiro, dezembro do ano anterior", () => {
    expect(mesPedido(undefined, "2026-12-15")).toBe("202611");
    expect(mesPedido("", "2027-01-03")).toBe("202612");
  });
  it("aceita AAAA-MM e recusa lixo", () => {
    expect(mesPedido("2026-08", "2026-12-15")).toBe("202608");
    expect(mesPedido("2026-13", "2026-12-15")).toBe("202611");
    expect(mesPedido("abc", "2026-12-15")).toBe("202611");
  });
  it("só fecha mês que terminou", () => {
    expect(mesTerminou("202611", "2026-12-01")).toBe(true);
    expect(mesTerminou("202612", "2026-12-31")).toBe(false);
  });
  it("nome e prazo", () => {
    expect(nomeMes("202611")).toBe("novembro de 2026");
    expect(diasParaPrazo("202611", "2026-12-02")).toBe(28);
    expect(diasParaPrazo("202611", "2026-12-31")).toBe(-1);
  });
});

describe("erros em linhas", () => {
  const e = { codigo: "X", tabela: "994" as const, linha: 2, campo: "valor_total", mensagem: "Tabela 994, linha 2: O total não bate." };
  const p = { placaDaLinha: () => "OSB4C21", veiculoDaLinha: () => "v1", abastecimentoDaLinha: () => "a1", ordemDaLinha: () => "o1" };
  it("994 aponta para o abastecimento; 995, para a ordem; o resto, para o veículo", () => {
    expect(listarErros([e], p)[0]).toMatchObject({ placa: "OSB4C21", mensagem: "O total não bate.", href: "/abastecimentos/a1", dica: "Corrija o campo valor total no registro." });
    expect(listarErros([{ ...e, tabela: "995" }], p)[0]!.href).toBe("/ordens-servico/o1");
    expect(listarErros([{ ...e, tabela: "989" }], p)[0]!.href).toBe("/veiculos/v1");
  });
  it("sem veículo, sem link", () => {
    const sem = { ...p, placaDaLinha: () => null, veiculoDaLinha: () => null };
    expect(listarErros([{ ...e, tabela: undefined, campo: undefined }], sem)[0]).toMatchObject({ placa: "Arquivo", href: null });
  });
  it("tira o prefixo da tabela", () => expect(semPrefixo("Tabela 995, linha 12: Falta o empenho.")).toBe("Falta o empenho."));
});

describe("resumo e formulários", () => {
  it("resumo igual em qualquer ordem; muda com hash ou contagem", () => {
    const a = [{ tabela: "994" as const, registros: 2, sha256: "x" }, { tabela: "989" as const, registros: 1, sha256: "y" }];
    expect(resumoMudou(a, [...a].reverse())).toBe(false);
    expect(resumoMudou(a, [{ ...a[0]!, sha256: "z" }, a[1]!])).toBe(true);
    expect(resumoMudou(a, [{ ...a[0]!, registros: 3 }, a[1]!])).toBe(true);
  });
  it("motivo de 10 letras no limite exato", () => {
    expect(esquemaReabrir.safeParse({ mes: "202611", motivo: "123456789" }).success).toBe(false);
    expect(esquemaReabrir.safeParse({ mes: "202611", motivo: "1234567890" }).success).toBe(true);
  });
  it("entrega pede nome e data; mês inválido recusa", () => {
    expect(esquemaEntrega.safeParse({ mes: "202611", recebedor: "X", data: "2026-12-02" }).success).toBe(false);
    expect(esquemaEntrega.safeParse({ mes: "202611", recebedor: "Servidor Fictício", data: "2026-12-02" }).success).toBe(true);
    expect(esquemaEntrega.safeParse({ mes: "202613", recebedor: "Servidor Fictício", data: "2026-12-02" }).success).toBe(false);
  });
});
