const PAGINA = 1000;
type Resposta<T> = { data: T[] | null; error: unknown };

/** Lê tudo em páginas: o banco devolve no máximo 1.000 linhas por pedido. A consulta precisa de ordem fixa. */
export async function paginas<T>(consulta: (de: number, ate: number) => PromiseLike<Resposta<T>>): Promise<Resposta<T>> {
  const tudo: T[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await consulta(de, de + PAGINA - 1);
    if (error || !data) return { data: null, error: error ?? "sem dados" };
    tudo.push(...data);
    if (data.length < PAGINA) return { data: tudo, error: null };
  }
}
