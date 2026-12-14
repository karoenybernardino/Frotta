import type { FocusEvent } from "react";

// O popover nativo já fecha com Esc e clique fora, mas não quando o Tab sai dele.
export function fechaAoSair(e: FocusEvent<HTMLElement>) {
  const alvo = e.relatedTarget;
  if (!alvo || e.currentTarget.contains(alvo)) return;
  const caixa = e.currentTarget.matches("[popover]") ? e.currentTarget : e.currentTarget.querySelector<HTMLElement>("[popover]");
  if (caixa?.matches(":popover-open")) caixa.hidePopover();
}
