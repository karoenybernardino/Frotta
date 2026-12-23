"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { Botao } from "./Botao";

type Estado = { erro?: string; ok?: string } | undefined;

// Formulário ligado a uma ação de servidor: mostra o resultado e trava o botão enquanto envia.
export function Formulario({
  acao,
  botao,
  variante = "destaque",
  limpar = false,
  linha = false,
  children,
}: {
  acao: (estado: Estado, dados: FormData) => Promise<Estado>;
  botao: string;
  variante?: "normal" | "principal" | "destaque";
  // Esvazia os campos depois de um envio que deu certo.
  limpar?: boolean;
  // Campos e botão na mesma linha, para usar dentro de tabela.
  linha?: boolean;
  children: ReactNode;
}) {
  const [estado, enviar, enviando] = useActionState(acao, undefined);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (limpar && estado?.ok) form.current?.reset();
  }, [estado, limpar]);

  return (
    <form
      ref={form}
      action={enviar}
      // Enviando por aqui, o React não apaga o que foi digitado quando há erro.
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(() => enviar(dados));
      }}
      className={linha ? "flex flex-wrap items-end gap-3" : "grid gap-5"}
    >
      {children}
      {estado?.erro && (
        <p role="alert" className="text-[13px] leading-5 font-semibold break-words whitespace-pre-line text-erro">
          {estado.erro}
        </p>
      )}
      {estado?.ok && (
        <p role="status" className="text-[13px] leading-6 font-semibold break-words whitespace-pre-line text-sucesso">
          {estado.ok}
        </p>
      )}
      <Botao type="submit" variante={variante} disabled={enviando} className={linha ? "min-h-[42px]" : "min-h-12 text-sm"}>
        {enviando ? "Aguarde…" : botao}
      </Botao>
    </form>
  );
}
