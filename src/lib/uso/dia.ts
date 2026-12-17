// Dia da tela (Fortaleza) e os limites dele em instantes. Sem banco.
const DIA = /^\d{4}-\d{2}-\d{2}$/;

export const diaValido = (v: string | undefined, padrao: string) => (v && DIA.test(v) && !Number.isNaN(Date.parse(v)) ? v : padrao);

/** Início e fim do dia em Fortaleza (UTC-3, sem horário de verão). */
export function limitesDoDia(dia: string) {
  const fim = new Date(`${dia}T00:00:00-03:00`);
  fim.setUTCDate(fim.getUTCDate() + 1);
  return { de: `${dia}T00:00:00-03:00`, ate: fim.toISOString() };
}
