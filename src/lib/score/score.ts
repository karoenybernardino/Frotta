// Score de motoristas (T23): começa em 100, cada ocorrência tira pontos até o teto do critério.

export const CRITERIOS = [
  { chave: "multas", nome: "Multas como condutor", peso: 10, teto: 25 },
  { chave: "ocorrencias", nome: "Ocorrências registradas", peso: 4, teto: 20 },
  { chave: "atrasos", nome: "Atrasos na devolução", peso: 3, teto: 15 },
  { chave: "consumo", nome: "Consumo abaixo da média do veículo", peso: 3, teto: 20 },
] as const;

export type LinhaScore = { condutor_id: string; nome: string; secretaria: string } & Record<(typeof CRITERIOS)[number]["chave"], number>;

export const perda = (l: LinhaScore, c: (typeof CRITERIOS)[number]) => Math.min(c.teto, l[c.chave] * c.peso);
export const nota = (l: LinhaScore) => Math.max(0, 100 - CRITERIOS.reduce((s, c) => s + perda(l, c), 0));
export const nivel = (n: number) =>
  n >= 85 ? ({ nivel: "ok", texto: "Ótimo" } as const) : n >= 65 ? ({ nivel: "aviso", texto: "Atenção" } as const) : ({ nivel: "erro", texto: "Precisa melhorar" } as const);
