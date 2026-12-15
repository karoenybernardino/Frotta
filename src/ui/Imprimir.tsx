"use client";

import { Botao } from "./Botao";

// Imprime a tela. O menu e o cabeçalho já saem da impressão (print:hidden na moldura).
export function Imprimir() {
  return (
    <Botao variante="principal" onClick={() => window.print()} className="print:hidden">
      Imprimir
    </Botao>
  );
}
