import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Moldura } from "@/ui/Moldura";

// Telas logadas. Sem login ainda (Etapa 2): usuário e entidade fictícios, e só existe com FROTTA_DESIGN=1.
export default function LayoutPainel({ children }: { children: ReactNode }) {
  if (process.env.FROTTA_DESIGN !== "1") notFound();
  return (
    <Moldura
      inicio="/demonstracao"
      usuario={{ nome: "Marta Alves", cargo: "Gestão de frota" }}
      entidade={{ nome: "Prefeitura Municipal de Serra Verde", brasao: "/demo/brasao.svg" }}
      avisos={{ caixa: 2, alertas: 6, suporte: 1 }}
    >
      {children}
    </Moldura>
  );
}
