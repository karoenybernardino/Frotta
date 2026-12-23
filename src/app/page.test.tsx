import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Pagina from "./page";
import { ARTIGOS } from "@/lib/blog";

test("a página inicial é o site: título, entrada no sistema e nada de demonstração sem contato", () => {
  render(<Pagina />);
  expect(screen.getByRole("heading", { level: 1, name: /pronta para o TCE-CE/ })).toBeDefined();
  expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe("/entrar");
  expect(screen.queryByRole("link", { name: "Pedir demonstração" })).toBeNull();
});

test("o rodapé leva ao blog e aos termos, e os endereços dos textos não se repetem", () => {
  render(<Pagina />);
  expect(screen.getByRole("link", { name: "Blog e notícias" }).getAttribute("href")).toBe("/blog");
  expect(screen.getByRole("link", { name: "Termos de uso" }).getAttribute("href")).toBe("/termos");
  expect(new Set(ARTIGOS.map((a) => a.slug)).size).toBe(ARTIGOS.length);
});
