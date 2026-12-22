// @vitest-environment node
import { expect, test } from "vitest";
import { especiaisDe, esquemaPedido, esquemaReserva, horaLocal } from "./uso";

const GUID = "00000000-0000-4000-8000-000000000001";
const pedido = { unidade: GUID, finalidade: "Transporte de pacientes", data: "2026-12-21", saida: "08:00", data_volta: "2026-12-21", volta: "12:00", origem: "Garagem central", percurso: "Hospital regional e volta", km: "120", justificativa: "Consulta agendada no hospital regional para dois pacientes.", passageiros: "3", paciente: "nao", nomes: "Fulano Fictício", tipo: "van", responsavel: "Recepção" };

test("pedido: aceita o certo e confere a volta", () => {
  expect(esquemaPedido.safeParse(pedido).success).toBe(true);
  const erro = (o: object) => esquemaPedido.safeParse({ ...pedido, ...o }).error?.issues[0]?.message;
  expect(erro({ volta: "07:00" })).toBe("A volta precisa ser depois da saída.");
  expect(erro({ km: "0" })).toBe("Digite os km estimados (1 a 99999).");
  expect(erro({ justificativa: "curta" })).toBe("Explique a necessidade (pelo menos 20 letras).");
});

test("viagem de paciente não aceita nomes; as outras exigem", () => {
  const ok = (o: object) => esquemaPedido.safeParse({ ...pedido, ...o }).success;
  expect(ok({ paciente: "sim", nomes: "" })).toBe(true);
  expect(ok({ paciente: "sim" })).toBe(false);
  expect(ok({ nomes: "" })).toBe(false);
  expect(ok({ paciente: undefined })).toBe(false);
});

test("autorização especial: fora do município, fim de semana e fora do expediente", () => {
  expect(especiaisDe({ data: "2026-12-21", saida: "08:00", volta: "12:00", fora: false })).toEqual([]);
  expect(especiaisDe({ data: "2026-12-26", saida: "08:00", volta: "12:00", fora: false })).toEqual(["fim_de_semana"]);
  expect(especiaisDe({ data: "2026-12-22", saida: "05:30", volta: "18:00", fora: true })).toEqual(["fora_municipio", "fora_expediente"]);
});

test("reserva: o fim vem depois do início", () => {
  const r = { veiculo: GUID, condutor: GUID, data: "2026-12-21", inicio: "10:00", fim: "10:00", passageiros: "2", destino: "Centro", motivo: "Entrega de material" };
  expect(esquemaReserva.safeParse(r).error?.issues[0]?.message).toBe("O fim precisa ser depois do início.");
  expect(esquemaReserva.safeParse({ ...r, fim: "11:00" }).success).toBe(true);
});

test("hora local usa o fuso de Fortaleza", () => {
  expect(horaLocal("2026-12-21T11:00:00Z")).toBe("08:00");
});

import { diaValido, limitesDoDia } from "./dia";

test("dia da tela: só data válida, com limites em Fortaleza", () => {
  expect(diaValido("2026-12-21", "2026-12-17")).toBe("2026-12-21");
  expect(diaValido("21/12", "2026-12-17")).toBe("2026-12-17");
  expect(diaValido(undefined, "2026-12-17")).toBe("2026-12-17");
  expect(limitesDoDia("2026-12-31")).toEqual({ de: "2026-12-31T00:00:00-03:00", ate: "2027-01-01T03:00:00.000Z" });
});
