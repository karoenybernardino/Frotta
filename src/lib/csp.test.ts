import { expect, test } from "vitest";
import { politicaCsp } from "./csp";

test("em produção a CSP não libera eval e proíbe ser aberta dentro de outro site", () => {
  const p = politicaCsp("abc", { dev: false });
  expect(p).not.toContain("unsafe-eval");
  expect(p).toContain("frame-ancestors 'none'");
  expect(p).toContain("'nonce-abc'");
});

test("em desenvolvimento libera eval, que o Next usa no recarregamento", () => {
  expect(politicaCsp("abc", { dev: true })).toContain("'unsafe-eval'");
});

test("o Supabase entra só pela origem, e endereço inválido é ignorado", () => {
  expect(politicaCsp("n", { dev: false, supabaseUrl: "https://x.supabase.co/rest/v1" })).toContain("connect-src 'self' https://x.supabase.co");
  expect(politicaCsp("n", { dev: false, supabaseUrl: "não é url" })).toContain("connect-src 'self' https://tiles.openfreemap.org;");
});
