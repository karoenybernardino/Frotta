// Regras puras de localização (decisão 0007). Sem rede e sem banco.
import { z } from "zod";

const numero = (rotulo: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((v) => Number(v.replace(",", ".")))
    .pipe(z.number(`Digite a ${rotulo} só com números.`).min(min, `A ${rotulo} vai de ${min} a ${max}.`).max(max, `A ${rotulo} vai de ${min} a ${max}.`));

export const esquemaCoordenadas = z.object({
  id: z.guid(),
  latitude: numero("latitude", -90, 90),
  longitude: numero("longitude", -180, 180),
});

export const esquemaEndereco = z.object({
  id: z.guid(),
  endereco: z.string().trim().min(8, "Digite o endereço completo, com cidade.").max(200, "Use até 200 caracteres."),
});

const RAIO_TERRA_M = 6_371_000;
const rad = (g: number) => (g * Math.PI) / 180;

/** Distância em metros entre dois pontos (fórmula de haversine). */
export function distanciaMetros(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * RAIO_TERRA_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Dentro do raio, descontada a imprecisão do GPS: só alerta quando a distância passa do raio mais a precisão. */
export const foraDoRaio = (distancia: number, raio: number, precisao: number) => distancia > raio + Math.max(0, precisao);
