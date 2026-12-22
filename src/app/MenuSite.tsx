"use client";

import { Icone } from "@/ui/Icone";

// Menu do site no celular. <details> já abre por toque e teclado; o script só fecha ao escolher a seção.
export function MenuSite({ secoes }: { secoes: string[][] }) {
  return (
    <details className="gaveta" onClick={(e) => { if ((e.target as Element).closest("a")) e.currentTarget.open = false; }}>
      <summary aria-label="Menu"><Icone nome="menu" /></summary>
      <nav aria-label="Seções do site">
        {secoes.map(([id, rotulo]) => <a key={id} href={`#${id}`}>{rotulo}</a>)}
      </nav>
    </details>
  );
}
