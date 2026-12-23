// Regras puras da Frota ao vivo (T37, decisão 0008): sem rede e sem banco.
export type Veiculo = {
  viagem_id: string;
  veiculo_id: string;
  veiculo: string;
  motorista: string;
  saida_em: string;
  latitude: number | null;
  longitude: number | null;
  velocidade_kmh: number | null;
  direcao: number | null;
  posicao_em: string | null;
  situacao: "andando" | "parado" | "sem_sinal";
  km_hoje: number;
};
export type Ponto = { latitude: number; longitude: number };

export const SITUACAO = { andando: "Andando", parado: "Parado", sem_sinal: "Sem sinal" } as const;

export type Consumo = { veiculo_id: string; veiculo: string; km_gps: number | null; km_hodometro: number | null; litros: number | null; km_por_litro: number | null; media_6m: number | null };

/** Consumo mais de 20% abaixo da média do próprio veículo nos últimos 6 meses. */
export const consumoBaixo = (c: Pick<Consumo, "km_por_litro" | "media_6m">) => c.km_por_litro !== null && c.media_6m !== null && c.km_por_litro < c.media_6m * 0.8;
