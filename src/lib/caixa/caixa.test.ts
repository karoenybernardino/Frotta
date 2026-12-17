// @vitest-environment node
import { expect, test } from "vitest";
import { destinoDe, esquemaPedido, esquemaTratar } from "./caixa";

const G = "00000000-0000-4000-8000-000000000001";
const pedido = { tipo: "servico", para: `p:${G}`, assunto: "Conserto da van", detalhes: "A van está sem freio e precisa de conserto." };

test("pedido: aceita o certo e explica o errado", () => {
  expect(esquemaPedido.safeParse(pedido).success).toBe(true);
  const erro = (o: object) => esquemaPedido.safeParse({ ...pedido, ...o }).error?.issues[0]?.message;
  expect(erro({ para: "" })).toBe("Escolha quem recebe.");
  expect(erro({ detalhes: "curto" })).toBe("Explique o pedido (pelo menos 10 letras).");
  expect(erro({ tipo: "outro" })).toBe("Escolha o tipo.");
  expect(erro({ prazo: "amanhã" })).toBeDefined();
});

test("o destino separa pessoa de secretaria", () => {
  expect(destinoDe(`p:${G}`)).toEqual({ pessoa: G, unidade: null });
  expect(destinoDe(`u:${G}`)).toEqual({ pessoa: null, unidade: G });
});

test("tratar: só as quatro ações", () => {
  expect(esquemaTratar.safeParse({ id: G, acao: "concluir", comentario: "Feito." }).success).toBe(true);
  expect(esquemaTratar.safeParse({ id: G, acao: "apagar" }).success).toBe(false);
});
