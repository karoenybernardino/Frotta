// Custo, ociosidade e antieconomicidade (RF11; T08 e T19). Sem banco.
import { diasEntre } from "@/lib/alertas/alertas";

/** Parado há mais de 30 dias: indicador do painel (Cartilha GFI de Minas). */
export const DIAS_OCIOSO = 30;
/** Mais de 2 meses sem uso: alerta de remanejamento (Manual de Fortaleza). */
export const DIAS_REMANEJAR = 60;
/** Manutenção no ano >= 30% do valor de mercado (Manual de Fortaleza). */
export const FRACAO_ANTIECONOMICO = 0.3;

export const DESTINOS = {
  remanejar: "Remanejar para outra secretaria",
  devolver: "Devolver ao locador",
  leiloar: "Mandar para leilão",
  reserva: "Manter como reserva",
} as const;

/** Linha de `custos_veiculos`. Os valores chegam como número do Postgres (numeric). */
export type LinhaCusto = {
  veiculo_id: string;
  placa: string | null;
  marca: string;
  modelo: string;
  secretaria: string | null;
  situacao: string | null;
  vinculacao: string;
  combustivel: number;
  manutencao: number;
  locacao: number;
  km: number;
  ultimo_uso: string;
  manutencao_ano: number;
  valor_mercado: number | null;
  despesas: number;
};

// Em centavos, para a soma não carregar erro de fração.
export const total = (l: LinhaCusto) => (Math.round(l.combustivel * 100) + Math.round(l.manutencao * 100) + Math.round(l.locacao * 100) + Math.round(l.despesas * 100)) / 100;
export const somaTotal = (ls: LinhaCusto[]) => ls.reduce((s, l) => s + Math.round(total(l) * 100), 0) / 100;
export const custoPorKm = (l: LinhaCusto) => (l.km > 0 && total(l) > 0 ? total(l) / l.km : null);

/** Na frota: em uso, ocioso ou sem destinação. Fora: cedido, sucata, alienado, devolvido. */
export const naFrota = (l: { situacao: string | null }) => !["2", "4", "5", "6", "7"].includes(l.situacao ?? "");

export const diasParado = (l: LinhaCusto, hoje: string) => Math.max(diasEntre(l.ultimo_uso, hoje), 0);
export const ocioso = (l: LinhaCusto, hoje: string) => naFrota(l) && (l.situacao === "3" || diasParado(l, hoje) > DIAS_OCIOSO);
export const antieconomico = (l: LinhaCusto) =>
  naFrota(l) && !!l.valor_mercado && l.manutencao_ano >= l.valor_mercado * FRACAO_ANTIECONOMICO;
