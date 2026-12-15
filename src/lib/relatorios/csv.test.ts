import { expect, it } from "vitest";
import { csv } from "./csv";

it("separa por ponto e vírgula, com BOM e CRLF", () => expect(csv([["a", "b"], ["1", "2"]])).toBe("\uFEFFa;b\r\n1;2\r\n"));
it("aspas, ponto e vírgula e quebra de linha ficam entre aspas", () => expect(csv([['diz "oi"; e sai', "x\ny"]])).toBe('\uFEFF"diz ""oi""; e sai";"x\ny"\r\n'));
it("neutraliza fórmula no começo do campo", () => {
  expect(csv([["=SOMA(A1)", "+1", "-2", "@x", "ok"]])).toBe("\uFEFF'=SOMA(A1);'+1;'-2;'@x;ok\r\n");
});
