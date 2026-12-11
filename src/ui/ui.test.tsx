import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { Botao } from "./Botao";
import { Campo } from "./Campo";
import { Painel } from "./Painel";

test("botão desativado não dispara o clique", () => {
  const clique = vi.fn();
  render(
    <Botao variante="principal" disabled onClick={clique}>
      Salvar
    </Botao>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(clique).not.toHaveBeenCalled();
});

test("botão é do tipo button por padrão, para não enviar formulário sem querer", () => {
  render(<Botao>Cancelar</Botao>);
  expect(screen.getByRole("button", { name: "Cancelar" }).getAttribute("type")).toBe("button");
});

test("campo com erro liga a mensagem ao campo e marca como inválido", () => {
  render(<Campo rotulo="Placa" erro="A placa tem 7 caracteres, como ABC1D23." />);
  const campo = screen.getByLabelText("Placa");
  expect(campo.getAttribute("aria-invalid")).toBe("true");
  const id = campo.getAttribute("aria-describedby");
  expect(id).toBeTruthy();
  expect(document.getElementById(id!)?.textContent).toContain("A placa tem 7 caracteres");
});

test("campo sem erro não fica marcado como inválido e mostra a dica", () => {
  render(<Campo rotulo="Placa" dica="Sem traço." />);
  const campo = screen.getByLabelText("Placa");
  expect(campo.getAttribute("aria-invalid")).toBeNull();
  expect(document.getElementById(campo.getAttribute("aria-describedby")!)?.textContent).toBe("Sem traço.");
});

test("painel é opaco, sem efeito de vidro", () => {
  const { container } = render(<Painel>Conteúdo</Painel>);
  expect(container.innerHTML).not.toMatch(/backdrop/);
});
