// @vitest-environment node
import { expect, test } from "vitest";
import { competenciaNumero, esquemaChamado, esquemaComunicado, esquemaFatura, protocoloChamado, situacaoEnvio, situacaoFatura } from "./suporte";

const G = "00000000-0000-4000-8000-000000000001";

test("chamado: explica o que falta", () => {
  const ok = { tema: "sim", urgencia: "normal", assunto: "Erro no envio", texto: "Não consigo enviar." };
  expect(esquemaChamado.safeParse(ok).success).toBe(true);
  expect(esquemaChamado.safeParse({ ...ok, tema: "x" }).error?.issues[0]?.message).toBe("Escolha o assunto.");
  expect(esquemaChamado.safeParse({ ...ok, texto: "" }).error?.issues[0]?.message).toBe("Conte o que aconteceu (pelo menos 5 letras).");
  expect(protocoloChamado(44)).toBe("SUP-0044");
});

test("fatura: valor em texto e competência em AAAA-MM", () => {
  const ok = { entidade: G, competencia: "2026-11", nota: "NF-1", valor: "1.890,50", vencimento: "2026-12-10" };
  const r = esquemaFatura.safeParse(ok);
  expect(r.success && r.data.valor).toBe("1890.50");
  expect(competenciaNumero("2026-11")).toBe(202611);
  expect(esquemaFatura.safeParse({ ...ok, competencia: "2026-13" }).success).toBe(false);
  expect(esquemaFatura.safeParse({ ...ok, valor: "0" }).success).toBe(false);
});

test("comunicado: para todos ou para um cliente", () => {
  const ok = { titulo: "Manutenção", tipo: "manutencao", mensagem: "O sistema fica fora do ar no sábado." };
  expect(esquemaComunicado.safeParse(ok).success).toBe(true);
  expect(esquemaComunicado.safeParse({ ...ok, para: "xx" }).success).toBe(false);
});

test("fatura: em atraso nasce da data", () => {
  expect(situacaoFatura({ situacao: "aberta", vencimento: "2026-12-10" }, "2026-12-11")).toBe("em_atraso");
  expect(situacaoFatura({ situacao: "aberta", vencimento: "2026-12-10" }, "2026-12-10")).toBe("a_vencer");
  expect(situacaoFatura({ situacao: "paga", vencimento: "2026-01-01" }, "2026-12-10")).toBe("paga");
});

test("envio: atrasa só depois do dia 30 do mês seguinte", () => {
  expect(situacaoEnvio(null, "202611", "2026-12-30")).toBe("em_dia");
  expect(situacaoEnvio(null, "202611", "2026-12-31")).toBe("atrasado");
  expect(situacaoEnvio("fechado", "202611", "2026-12-31")).toBe("fechado");
  expect(situacaoEnvio("entregue", "202611", "2026-12-31")).toBe("entregue");
});
