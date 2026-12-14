const CORES = { ok: "text-sucesso", aviso: "text-accent-text", erro: "text-erro", neutro: "text-muted" } as const;

// Selo de situação: a cor acompanha o texto, nunca fala sozinha.
export function Situacao({ nivel, texto }: { nivel: keyof typeof CORES; texto: string }) {
  return <span className={`text-xs font-semibold whitespace-nowrap ${CORES[nivel]}`}>{texto}</span>;
}
