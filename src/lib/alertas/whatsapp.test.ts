import { expect, test } from "vitest";
import { linkWhatsapp } from "./whatsapp";

test("o texto leva título, placa, secretaria e data, sem o texto livre do alerta", () => {
  const link = linkWhatsapp({ titulo: "Vence hoje", placa: null, secretaria: "Saúde", quando: "2026-03-01", texto: "Nome de Alguém" } as never);
  expect(decodeURIComponent(link)).toBe("https://wa.me/?text=FROTTA: Vence hoje · Saúde · 01/03/2026");
});
