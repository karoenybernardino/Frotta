"use client";

import { useEffect } from "react";
import { limparFilas } from "@/lib/movel/posicoes";

/** Sem viagem ou na tela de entrada (saiu, caiu por inatividade ou vai entrar outra pessoa): a fila não fica no aparelho. */
export function LimparFilas() {
  useEffect(() => limparFilas(localStorage), []);
  return null;
}
