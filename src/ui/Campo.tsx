import { useId, type InputHTMLAttributes } from "react";
import { EntradaData } from "./EntradaData";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  rotulo: string;
  dica?: string;
  // Diz o que houve e como corrigir (AGENTS.md, 03).
  erro?: string;
};

export function Campo({ rotulo, dica, erro, id, className = "", ...props }: Props) {
  const gerado = useId();
  const idCampo = id ?? gerado;
  const idTexto = `${idCampo}-texto`;
  const texto = erro ?? dica;
  const Entrada = props.type === "date" || props.type === "month" ? EntradaData : "input";
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label htmlFor={idCampo} className="text-xs leading-4 font-semibold text-text">
        {rotulo}
      </label>
      <Entrada
        id={idCampo}
        aria-invalid={erro ? true : undefined}
        aria-describedby={texto ? idTexto : undefined}
        className={`min-h-[42px] w-full rounded-[10px] border bg-surface px-3 text-text tabular-nums placeholder:text-muted ${
          erro ? "border-erro shadow-[inset_0_0_0_1px_var(--erro)]" : "border-border-forte hover:border-muted"
        }`}
        {...props}
      />
      {texto && (
        <p id={idTexto} className={`text-xs leading-[18px] ${erro ? "font-semibold text-erro" : "text-muted"}`}>
          {texto}
        </p>
      )}
    </div>
  );
}
