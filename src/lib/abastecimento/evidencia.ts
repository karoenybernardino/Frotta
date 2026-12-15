// Selo de evidência (docs/requisitos.md, RF07): quais provas o abastecimento tem.
// QR e GPS chegam com o app do motorista e do posto (etapa 8). No web, são as três provas anexadas.
export const PROVAS = {
  qr: "QR do posto",
  gps: "Localização",
  hodometro: "Foto do hodômetro",
  bomba: "Foto da bomba",
  nota_fiscal: "Nota fiscal",
} as const;
export type Prova = keyof typeof PROVAS;

/** Provas que o web sabe registrar hoje, pela categoria do anexo. */
export const PROVAS_ANEXADAS: Prova[] = ["hodometro", "bomba", "nota_fiscal"];

export function selo(categorias: readonly string[]) {
  const presentes = (Object.keys(PROVAS) as Prova[]).filter((p) => categorias.includes(p) && PROVAS_ANEXADAS.includes(p));
  return { presentes, total: Object.keys(PROVAS).length, texto: `${presentes.length} de ${Object.keys(PROVAS).length} provas` };
}
