import type { ReactNode } from "react";

// Remonta a cada troca de tela: a entrada curta acontece de novo.
export default function Entrada({ children }: { children: ReactNode }) {
  // A grade repete o vão do <main>, que só enxerga este div.
  return <div className="entra grid grid-cols-[minmax(0,1fr)] gap-7">{children}</div>;
}
