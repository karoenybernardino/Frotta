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

const LARGURA = 1000;
const ALTURA = 560;
const MARGEM = 40;

/** Leva latitude e longitude para o desenho (projeção simples, boa para uma cidade): `x` e `y` em pixels do desenho. */
export function projetar(pontos: Ponto[]): (p: Ponto) => { x: number; y: number } {
  if (pontos.length === 0) return () => ({ x: LARGURA / 2, y: ALTURA / 2 });
  const lats = pontos.map((p) => p.latitude);
  const lngs = pontos.map((p) => p.longitude);
  const fator = Math.cos(((Math.min(...lats) + Math.max(...lats)) / 2 * Math.PI) / 180);
  // Área mínima de uns 500 m: com um ponto só (ou pontos colados) o desenho não estoura nem some.
  const alarga = (min: number, max: number, minimo: number): [number, number] => (max - min < minimo ? [(min + max) / 2 - minimo / 2, (min + max) / 2 + minimo / 2] : [min, max]);
  const [minLat, maxLat] = alarga(Math.min(...lats), Math.max(...lats), 0.005);
  const [minLng, maxLng] = alarga(Math.min(...lngs), Math.max(...lngs), 0.005 / fator);
  const largura = (maxLng - minLng) * fator;
  const altura = maxLat - minLat;
  const escala = Math.min((LARGURA - 2 * MARGEM) / largura, (ALTURA - 2 * MARGEM) / altura);
  const sobraX = (LARGURA - largura * escala) / 2;
  const sobraY = (ALTURA - altura * escala) / 2;
  return (p) => ({ x: sobraX + (p.longitude - minLng) * fator * escala, y: sobraY + (maxLat - p.latitude) * escala });
}
export const TELA = { largura: LARGURA, altura: ALTURA };
