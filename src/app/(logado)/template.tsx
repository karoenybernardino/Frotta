import type { ReactNode } from "react";

// Remonta a cada troca de tela: a entrada curta acontece de novo.
export default function Entrada({ children }: { children: ReactNode }) {
  return <div className="entra">{children}</div>;
}
