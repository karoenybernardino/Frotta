import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Pagina from "./page";

test("a página inicial é o site: título, entrada no sistema e nada de demonstração sem contato", () => {
  render(<Pagina />);
  expect(screen.getByRole("heading", { level: 1, name: /pronta para o TCE-CE/ })).toBeDefined();
  expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe("/entrar");
  expect(screen.queryByRole("link", { name: "Pedir demonstração" })).toBeNull();
});
