import { describe, expect, it } from "vitest";
import { diasEntre, montarAlertas, type Entrada } from "./alertas";

const base: Entrada = {
  hoje: "2026-12-10",
  veiculo: (id) => (id ? { placa: "ABC1D23", secretaria: "Saúde" } : undefined),
  abastecimentos: [],
  vencimentos: [],
  ordens: [],
};
const venc = (fim: string) => ({ chave: `contrato:${fim}`, rotulo: "Contrato 009/2026", fim, veiculo_id: null, href: "/fornecedores" });

describe("vencimentos", () => {
  it("30 dias entra como atenção; 31 não entra", () => {
    expect(montarAlertas({ ...base, vencimentos: [venc("2027-01-09")] })[0]).toMatchObject({ gravidade: "Atenção", titulo: "Vence em 30 dias" });
    expect(montarAlertas({ ...base, vencimentos: [venc("2027-01-10")] })).toEqual([]);
  });
  it("7 dias já é grave; 8 ainda é atenção", () => {
    expect(montarAlertas({ ...base, vencimentos: [venc("2026-12-17")] })[0]!.gravidade).toBe("Grave");
    expect(montarAlertas({ ...base, vencimentos: [venc("2026-12-18")] })[0]!.gravidade).toBe("Atenção");
  });
  it("hoje e vencido", () => {
    expect(montarAlertas({ ...base, vencimentos: [venc("2026-12-10")] })[0]!.titulo).toBe("Vence hoje");
    expect(montarAlertas({ ...base, vencimentos: [venc("2026-12-09")] })[0]).toMatchObject({ titulo: "Vencido há 1 dia", gravidade: "Grave" });
  });
});

describe("presenças no posto", () => {
  it("longe do posto e sem posição alertam; dentro nem chega aqui", () => {
    const p = (situacao: "fora" | "sem_posicao", distancia_m: number | null) => ({ id: situacao, posto: "Posto Um", motorista: "Motorista Um", situacao, distancia_m, dia: "2026-12-10" });
    const r = montarAlertas({ ...base, presencas: [p("fora", 2000), p("sem_posicao", null)] });
    expect(r.map((a) => a.titulo).sort()).toEqual(["Longe do posto, a 2000 m", "Presença sem posição"]);
    expect(r[0]).toMatchObject({ tipo: "Presença no posto", href: "/presencas" });
  });
});

describe("frota ao vivo", () => {
  it("veículo sem sinal alerta uma vez por viagem", () => {
    const r = montarAlertas({ ...base, semSinal: [{ viagem_id: "v9", veiculo: "ABC1D23", motorista: "Motorista Um", dia: "2026-12-10" }] });
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ chave: "sem_sinal:v9", tipo: "Frota ao vivo", href: "/frota-ao-vivo" });
  });
});

describe("ordens abertas", () => {
  const ordem = (data_os: string) => ({ id: "os1", numero: "0231", data_os, veiculo_id: "v1" });
  it("15 dias não alerta; 16 alerta como atenção; 31 é grave", () => {
    expect(montarAlertas({ ...base, ordens: [ordem("2026-11-25")] })).toEqual([]);
    expect(montarAlertas({ ...base, ordens: [ordem("2026-11-24")] })[0]).toMatchObject({ gravidade: "Atenção", titulo: "Ordem 0231 aberta há 16 dias", href: "/ordens-servico/os1" });
    expect(montarAlertas({ ...base, ordens: [ordem("2026-11-10")] })[0]!.gravidade).toBe("Atenção");
    expect(montarAlertas({ ...base, ordens: [ordem("2026-11-09")] })[0]!.gravidade).toBe("Grave");
  });
});

describe("abastecimento", () => {
  it("um alerta por código, com a gravidade do código e chave estável", () => {
    const r = montarAlertas({ ...base, abastecimentos: [{ id: "a1", data: "2026-12-09", veiculo_id: "v1", alertas: ["duplicado", "preco_contrato"] }] });
    expect(r.map((a) => [a.chave, a.gravidade])).toEqual([["abastecimento:a1:duplicado", "Grave"], ["abastecimento:a1:preco_contrato", "Atenção"]]);
    expect(r[0]).toMatchObject({ placa: "ABC1D23", secretaria: "Saúde", href: "/abastecimentos/a1" });
  });
  it("código que não conhecemos vira atenção, sem quebrar", () => {
    expect(montarAlertas({ ...base, abastecimentos: [{ id: "a1", data: "2026-12-09", veiculo_id: "v1", alertas: ["novo"] }] })[0]).toMatchObject({ gravidade: "Atenção", titulo: "novo" });
  });
  it("grave primeiro, depois o mais novo", () => {
    const r = montarAlertas({
      ...base,
      abastecimentos: [
        { id: "a1", data: "2026-12-01", veiculo_id: "v1", alertas: ["intervalo"] },
        { id: "a2", data: "2026-12-05", veiculo_id: "v1", alertas: ["intervalo"] },
        { id: "a3", data: "2026-11-01", veiculo_id: "v1", alertas: ["duplicado"] },
      ],
    });
    expect(r.map((a) => a.chave.split(":")[1])).toEqual(["a3", "a2", "a1"]);
  });
});

it("diasEntre atravessa o fim do ano", () => expect(diasEntre("2026-12-31", "2027-01-02")).toBe(2));

describe("alertas da etapa 9a", () => {
  const vazio = { hoje: "2026-03-10", veiculo: () => ({ placa: "ABC1D23", secretaria: "Saúde" }), abastecimentos: [], vencimentos: [], ordens: [] };
  it("CNH avisa a partir de 90 dias e fica grave quando vence", () => {
    const r = montarAlertas({ ...vazio, cnhs: [{ id: "a", nome: "Fictício", validade: "2026-06-08" }, { id: "b", nome: "Fictício", validade: "2026-06-09" }, { id: "c", nome: "Fictício", validade: "2026-03-09" }] });
    expect(r.map((a) => [a.chave, a.gravidade])).toEqual([["cnh:c:2026-03-09", "Grave"], ["cnh:a:2026-06-08", "Atenção"]]);
  });
  it("cota só alerta acima do limite; parado e antieconômico levam o veículo", () => {
    const r = montarAlertas({
      ...vazio,
      cotas: [{ id: "a", quem: "Saúde", veiculo_id: null, litros: 100, consumido: 100 }, { id: "b", quem: "Obras", veiculo_id: null, litros: 100, consumido: 100.5 }],
      parados: [{ veiculo_id: "v", dias: 61 }],
      antieconomicos: [{ veiculo_id: "v", fracao: 31 }],
    });
    expect(r.map((a) => a.chave)).toEqual(["antieconomico:v:2026", "cota:b:2026-03", "parado:v:2026"]);
    expect(r[0]!.placa).toBe("ABC1D23");
    for (const a of r) expect(a.chave).toMatch(/^[a-z0-9_:.-]{5,120}$/);
  });
});
