import { afterEach, expect, test, vi } from "vitest";

const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({ notFound }));

afterEach(() => {
  vi.unstubAllEnvs();
  notFound.mockClear();
});

test("sem FROTTA_DESIGN=1 a página de apoio responde 404", async () => {
  vi.stubEnv("FROTTA_DESIGN", "");
  const { default: Pagina } = await import("./page");
  expect(() => Pagina()).toThrow("NEXT_NOT_FOUND");
  expect(notFound).toHaveBeenCalledOnce();
});

test("com FROTTA_DESIGN=1 a página abre", async () => {
  vi.stubEnv("FROTTA_DESIGN", "1");
  const { default: Pagina } = await import("./page");
  expect(() => Pagina()).not.toThrow();
  expect(notFound).not.toHaveBeenCalled();
});
