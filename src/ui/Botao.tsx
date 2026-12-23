import type { ButtonHTMLAttributes } from "react";

type Variante = "normal" | "principal" | "destaque";

// Medidas do quadro (docs/telas/base.css, .bt). Destaque em âmbar: um por tela.
const VARIANTES: Record<Variante, string> = {
  normal: "border-border-forte bg-transparent text-text enabled:hover:bg-surface-2",
  principal: "border-principal-borda bg-principal text-principal-texto enabled:hover:bg-principal-hover",
  destaque: "border-accent bg-accent text-accent-contraste enabled:hover:bg-accent-hover",
};

export function Botao({
  variante = "normal",
  type = "button",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      type={type}
      className={`salta inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border px-4 text-[13px] leading-5 font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-2 disabled:text-muted ${VARIANTES[variante]} ${className}`}
      {...props}
    />
  );
}
