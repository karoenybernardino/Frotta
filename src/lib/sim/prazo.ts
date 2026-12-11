/** Prazo do SIM: dia 30 do mês seguinte; se o mês não tem dia 30 (fevereiro), o último dia. AAAA-MM-DD. */
export function prazoDeEnvio(anoMes: string): string {
  const ano = Number(anoMes.slice(0, 4));
  const mes = Number(anoMes.slice(4, 6));
  if (!/^\d{6}$/.test(anoMes) || mes < 1 || mes > 12) throw new Error("Mês inválido: use AAAAMM.");
  const proximoAno = mes === 12 ? ano + 1 : ano;
  const proximoMes = mes === 12 ? 1 : mes + 1;
  const ultimoDia = new Date(Date.UTC(proximoAno, proximoMes, 0)).getUTCDate();
  const dia = Math.min(30, ultimoDia);
  return `${proximoAno}-${String(proximoMes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}
