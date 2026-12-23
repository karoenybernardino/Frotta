import type { ReactNode } from "react";

// Título de tela dos quadros, com a ação principal à direita.
export function Cabecalho({ titulo, texto, children }: { titulo: string; texto: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="grid gap-1">
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">{titulo}</h1>
        <p className="text-muted">{texto}</p>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}

export const LINK_PRINCIPAL =
  "inline-flex min-h-10 items-center rounded-[10px] border border-accent bg-accent px-4 text-[13px] font-medium text-accent-contraste hover:bg-accent-hover";
export const LINK_NORMAL = "inline-flex min-h-10 items-center rounded-[10px] border border-border-forte px-4 text-[13px] font-medium hover:bg-surface-2";
