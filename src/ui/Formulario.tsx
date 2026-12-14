"use client";

import { useActionState, type ReactNode } from "react";
import { Botao } from "./Botao";

type Estado = { erro?: string } | undefined;

// Formulário ligado a uma ação de servidor: mostra o erro e trava o botão enquanto envia.
export function Formulario({
  acao,
  botao,
  children,
}: {
  acao: (estado: Estado, dados: FormData) => Promise<Estado>;
  botao: string;
  children: ReactNode;
}) {
  const [estado, enviar, enviando] = useActionState(acao, undefined);
  return (
    <form action={enviar} className="grid gap-5">
      {children}
      {estado?.erro && (
        <p role="alert" className="text-[13px] leading-5 font-semibold text-erro">
          {estado.erro}
        </p>
      )}
      <Botao type="submit" variante="destaque" disabled={enviando} className="min-h-12 text-sm">
        {enviando ? "Aguarde…" : botao}
      </Botao>
    </form>
  );
}
