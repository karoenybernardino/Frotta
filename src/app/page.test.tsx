import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Pagina from "./page";

test("a página inicial mostra o nome FROTTA como título principal", () => {
  render(<Pagina />);
  expect(screen.getByRole("heading", { level: 1, name: "FROTTA" })).toBeDefined();
});
