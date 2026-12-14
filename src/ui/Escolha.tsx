import { useId, type SelectHTMLAttributes } from "react";

// Lista nativa, com a mesma medida do Campo (docs/telas/base.css, .campo select).
export function Escolha({ rotulo, dica, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { rotulo: string; dica?: string }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs leading-4 font-semibold text-text">
        {rotulo}
      </label>
      <select
        id={id}
        aria-describedby={dica ? `${id}-texto` : undefined}
        className="min-h-[42px] w-full rounded-[10px] border border-border-forte bg-surface px-3 text-text hover:border-muted"
        {...props}
      >
        {children}
      </select>
      {dica && (
        <p id={`${id}-texto`} className="text-xs leading-[18px] text-muted">
          {dica}
        </p>
      )}
    </div>
  );
}
