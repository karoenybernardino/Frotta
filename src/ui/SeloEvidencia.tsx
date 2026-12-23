import { PROVAS, selo, type Prova } from "@/lib/abastecimento/evidencia";

// Mostra quais provas o abastecimento tem. A cor acompanha o texto: nunca fala sozinha.
export function SeloEvidencia({ categorias, detalhado = false }: { categorias: readonly string[]; detalhado?: boolean }) {
  const { presentes, texto } = selo(categorias);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs">
      <span className="font-semibold">{texto}</span>
      {detalhado && (
        <ul className="flex flex-wrap gap-1.5">
          {(Object.keys(PROVAS) as Prova[]).map((p) => {
            const tem = presentes.includes(p);
            return (
              <li key={p} className={`rounded-full border px-2 py-0.5 ${tem ? "border-sucesso text-sucesso" : "border-border text-muted"}`}>
                {PROVAS[p]}: {tem ? "sim" : p === "qr" || p === "gps" ? "não registrado" : "falta"}
              </li>
            );
          })}
        </ul>
      )}
    </span>
  );
}
