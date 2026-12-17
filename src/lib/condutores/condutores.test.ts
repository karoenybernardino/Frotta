// @vitest-environment node
import { expect, test } from "vitest";
import { cnhPorFinal, cpfPorMeio, esquemaCondutor, esquemaTransferencia, situacaoCnh } from "./condutores";

const GUID = "00000000-0000-4000-8000-000000000001";
const GUID2 = "00000000-0000-4000-8000-000000000002";

test("a máscara mostra só o meio do CPF e o fim da CNH", () => {
  expect(cpfPorMeio("456789")).toBe("***.456.789-**");
  expect(cnhPorFinal("8901")).toBe("*******8901");
});

test("CNH: vencida bloqueia, até 90 dias avisa, depois fica em dia", () => {
  expect(situacaoCnh("2026-12-16", "2026-12-17")).toMatchObject({ nivel: "erro", vencida: true });
  expect(situacaoCnh("2026-12-17", "2026-12-17")).toMatchObject({ nivel: "aviso", vencida: false, texto: "CNH vence hoje" });
  expect(situacaoCnh("2027-03-17", "2026-12-17")).toMatchObject({ nivel: "aviso", texto: "CNH vence em 90 dias" });
  expect(situacaoCnh("2027-03-18", "2026-12-17")).toMatchObject({ nivel: "ok", vencida: false });
});

const condutor = { unidade: GUID, nome: "Condutor Fictício", matricula: "1001", vinculo: "efetivo", cpf: "529.982.247-25", rg: "2003001", cnh: "12345678901", categoria: "D", primeira: "2004-03-15", validade: "2030-01-01" };

test("condutor: aceita o certo e explica o errado", () => {
  expect(esquemaCondutor.safeParse(condutor).success).toBe(true);
  const erro = (o: object) => esquemaCondutor.safeParse({ ...condutor, ...o }).error?.issues[0]?.message;
  expect(erro({ cpf: "123.456.789-00" })).toBe("O CPF não é válido. Confira os números.");
  expect(erro({ cnh: "123" })).toBe("O número da CNH tem 11 números.");
  expect(erro({ validade: "2004-03-15" })).toBe("A validade precisa ser depois da primeira habilitação.");
  expect(erro({ categoria: "Z" })).toBe("Escolha a categoria da CNH.");
});

const termo = { veiculo: GUID, de: GUID, para: GUID2, data: "2026-12-10", tipo: "definitiva", ato: "Portaria 112/2026", recebedor: GUID2, odometro: "180", combustivel: "meio", avarias: "Sem avarias", motivo: "Obras precisa de apoio." };

test("transferência: secretarias diferentes e volta só na temporária", () => {
  expect(esquemaTransferencia.safeParse(termo).success).toBe(true);
  const erro = (o: object) => esquemaTransferencia.safeParse({ ...termo, ...o }).error?.issues[0]?.message;
  expect(erro({ para: GUID })).toBe("A secretaria nova é a mesma de hoje. Escolha outra.");
  expect(erro({ tipo: "temporaria" })).toBe("Informe a data de volta só na transferência temporária.");
  expect(erro({ volta: "2027-01-01" })).toBe("Informe a data de volta só na transferência temporária.");
  expect(erro({ tipo: "temporaria", volta: "2026-12-10" })).toBe("A volta precisa ser depois da transferência.");
});
