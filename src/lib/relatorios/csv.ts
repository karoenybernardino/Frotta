// CSV que abre certo no Excel em português: UTF-8 com BOM, ponto e vírgula e CRLF.
// Texto que começa com = + - @ vira texto (apóstrofo na frente): ninguém executa fórmula vinda de um cadastro.
const campo = (v: string) => {
  const seguro = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\r\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
};

export const csv = (linhas: string[][]) => `\uFEFF${linhas.map((l) => l.map(campo).join(";")).join("\r\n")}\r\n`;
