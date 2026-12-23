import type { HTMLAttributes } from "react";

// O web não usa vidro (DESIGN_SYSTEM.md, 05): painel opaco, borda fina, canto de 14 px.
export function Painel({ className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={`salta min-w-0 rounded-[14px] border border-border bg-surface ${className}`} {...props} />;
}
