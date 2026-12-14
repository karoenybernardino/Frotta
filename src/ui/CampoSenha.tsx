"use client";

import { useState, type ComponentProps } from "react";
import { Campo } from "./Campo";

export function CampoSenha(props: ComponentProps<typeof Campo>) {
  const [aberta, setAberta] = useState(false);
  return (
    <div className="grid gap-1">
      <Campo {...props} type={aberta ? "text" : "password"} />
      <button type="button" aria-pressed={aberta} onClick={() => setAberta(!aberta)} className="min-h-6 cursor-pointer justify-self-end text-xs text-muted underline underline-offset-4">
        {aberta ? "Ocultar" : "Mostrar"} {props.rotulo.toLowerCase()}
      </button>
    </div>
  );
}
