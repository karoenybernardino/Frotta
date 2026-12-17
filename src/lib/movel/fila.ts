// Fila de envio sem internet (M08). Guarda no aparelho o que ainda não chegou ao servidor, com a hora real do fato.
// Sem banco e sem navegador: recebe o armazenamento, para testar à parte.
import { z } from "zod";

export const TIPOS_OCORRENCIA = { avaria: "Avaria", pneu: "Pneu", acidente: "Acidente", multa: "Multa", outro: "Outro" } as const;
export const CHAVE_FILA = "frotta.fila.ocorrencias";

export const esquemaOcorrencia = z.object({
  chave: z.guid(),
  veiculo: z.guid(),
  tipo: z.enum(["avaria", "pneu", "acidente", "multa", "outro"], "Escolha o tipo da ocorrência."),
  descricao: z.string().trim().min(5, "Conte o que aconteceu (pelo menos 5 letras).").max(500, "Use até 500 caracteres."),
  ocorreu_em: z.iso.datetime("A hora do aparelho não está certa."),
});
export type Ocorrencia = z.infer<typeof esquemaOcorrencia>;
/** Um item da fila: a ocorrência e, se o servidor recusou, a frase que ele devolveu. */
export type ItemFila = Ocorrencia & { recusa?: string };

type Armazem = Pick<Storage, "getItem" | "setItem">;

export function lerFila(a: Armazem): ItemFila[] {
  try {
    const bruto: unknown = JSON.parse(a.getItem(CHAVE_FILA) ?? "[]");
    return Array.isArray(bruto) ? bruto.flatMap((x) => (esquemaOcorrencia.safeParse(x).success ? [x as ItemFila] : [])) : [];
  } catch {
    return [];
  }
}
const gravar = (a: Armazem, fila: ItemFila[]) => a.setItem(CHAVE_FILA, JSON.stringify(fila));

export function enfileirar(a: Armazem, o: Ocorrencia) {
  const fila = lerFila(a);
  // A mesma chave não entra duas vezes.
  if (!fila.some((x) => x.chave === o.chave)) gravar(a, [...fila, o]);
}
export const remover = (a: Armazem, chave: string) => gravar(a, lerFila(a).filter((x) => x.chave !== chave));
export const marcarRecusa = (a: Armazem, chave: string, recusa: string) => gravar(a, lerFila(a).map((x) => (x.chave === chave ? { ...x, recusa } : x)));
/** O que ainda vale tentar enviar: o que o servidor não recusou. */
export const pendentes = (a: Armazem) => lerFila(a).filter((x) => !x.recusa);
