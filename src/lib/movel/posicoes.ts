// Fila de posições guardada no aparelho (celular pode ser compartilhado): uma por pessoa e viagem.
const PREFIXO = "frotta.posicoes";

export const chaveDaFila = (pessoa: string, viagem: string) => `${PREFIXO}.${pessoa}.${viagem}`;

/** Apaga as filas do aparelho, menos a de `manter`. */
export function limparFilas(deposito: Storage, manter?: string) {
  const chaves = Array.from({ length: deposito.length }, (_, i) => deposito.key(i));
  for (const k of chaves) if (k?.startsWith(PREFIXO) && k !== manter) deposito.removeItem(k);
}

/** Alerta quando a última execução falhou, passou de 48 horas ou nunca houve. */
export const limpezaEmAlerta = (ultima: { executada_em: string; ok: boolean } | undefined, agora = Date.now()) =>
  !ultima?.ok || agora - Date.parse(ultima.executada_em) > 48 * 3_600_000;
