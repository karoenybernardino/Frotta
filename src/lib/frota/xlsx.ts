import "server-only";
import { readSheet } from "read-excel-file/node";

type Celula = string | number | boolean | Date | null | undefined;

/** Valor da célula como texto da planilha CSV: data vira AAAA-MM-DD, número perde o ".0". */
export function celulaEmTexto(c: Celula): string {
  if (c == null) return "";
  if (c instanceof Date) return c.toISOString().slice(0, 10);
  return String(c);
}

// O Excel guarda RENAVAM e CPF como número quando a coluna não é texto: o zero da frente some.
const COM_ZEROS: Record<string, number> = { renavam: 11, cpf_gestor: 11, cpf_cessionario: 11 };

/** Primeira aba do .xlsx, no mesmo formato de lerCsv. */
export async function lerXlsx(bytes: Uint8Array): Promise<string[][]> {
  const linhas = (await readSheet(Buffer.from(bytes))) as Celula[][];
  const cabecalho = (linhas[0] ?? []).map((c) => celulaEmTexto(c).trim().toLowerCase());
  return linhas.map((linha, i) =>
    linha.map((c, col) => {
      const texto = celulaEmTexto(c);
      const largura = COM_ZEROS[cabecalho[col] ?? ""];
      return i > 0 && largura && /^\d+$/.test(texto) ? texto.padStart(largura, "0") : texto;
    }),
  );
}
