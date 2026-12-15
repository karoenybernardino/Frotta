// Alertas do abastecimento (docs/requisitos.md, "Valores padrão dos alertas"). Não bloqueiam: avisam.
// Os limites vêm da entidade (regras_alerta) e, sem eles, dos padrões de REGRAS.
import { REGRAS } from "@/lib/frota/apoio";

export const ALERTAS = {
  intervalo: "Intervalo curto desde o último abastecimento deste veículo",
  duplicado: "Parece duplicado: hodômetro e litros quase iguais a outro lançamento",
  preco_contrato: "Preço acima do contrato",
  preco_impossivel: "Preço impossível (provável erro de digitação)",
  hodometro_repetido: "Hodômetro repetido em vários abastecimentos seguidos",
} as const;
export type AlertaCodigo = keyof typeof ALERTAS;

export type ContratoPreco = { fornecedor_id: string; inicio: string; fim: string; precos: Record<string, string> };

/** Preço do combustível no contrato vigente do fornecedor na data, ou null. */
export const precoDoContrato = (contratos: ContratoPreco[], fornecedor: string, data: string, combustivel: string) =>
  contratos.find((c) => c.fornecedor_id === fornecedor && c.inicio <= data && data <= c.fim)?.precos[combustivel] ?? null;

export type Leitura = { data: string; hora: string | null; odometro: number; quantidade: string };
type Novo = Leitura & { preco_unitario: string };

const limite = (limites: Record<string, string>, chave: keyof typeof REGRAS) => Number(limites[chave] ?? REGRAS[chave][2]);
const milissegundos = (l: { data: string; hora: string | null }) => Date.parse(`${l.data}T${l.hora ?? "12:00"}:00Z`);
// Texto decimal em milésimos inteiros, sem passar por número com vírgula.
const milesimos = (v: string) => BigInt(Math.round(Number(v) * 1000));

/**
 * `anteriores`: abastecimentos do mesmo veículo, sem os cancelados, do mais novo ao mais velho.
 * `precoContratado`: preço do contrato vigente do fornecedor para o combustível (3 casas), ou null.
 */
export function calcularAlertas(novo: Novo, anteriores: Leitura[], precoContratado: string | null, limites: Record<string, string> = {}): AlertaCodigo[] {
  const alertas: AlertaCodigo[] = [];
  const antes = anteriores.filter((a) => milissegundos(a) <= milissegundos(novo));

  const horas = limite(limites, "intervalo_abastecimento");
  const ultimo = antes[0];
  if (ultimo && (milissegundos(novo) - milissegundos(ultimo)) / 3_600_000 < horas) alertas.push("intervalo");

  if (anteriores.some((a) => Math.abs(a.odometro - novo.odometro) <= 1 && Math.abs(Number(a.quantidade) - Number(novo.quantidade)) <= 1)) {
    alertas.push("duplicado");
  }

  // Tolerância de R$ 0,01 sobre o contrato (o preço do SIM tem 2 casas; o do contrato, 3).
  if (precoContratado && milesimos(novo.preco_unitario) > milesimos(precoContratado) + 10n) alertas.push("preco_contrato");
  if (milesimos(novo.preco_unitario) <= 1000n) alertas.push("preco_impossivel");

  const n = limite(limites, "hodometro_repetido");
  const seguidos = [novo, ...antes].slice(0, n);
  if (seguidos.length === n && seguidos.every((a) => a.odometro === novo.odometro) && new Set(seguidos.map((a) => a.data)).size === n) {
    alertas.push("hodometro_repetido");
  }
  return alertas;
}
