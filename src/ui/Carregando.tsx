"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

// Tela de carregamento da marca: a gota se desenha e o sinal âmbar aparece (MARCA-FROTTA.md).
// Fica por cima da tela atual, sem trocar o conteúdo, e só se a troca demorar.
export function Carregando() {
  const tela = `${usePathname()}?${useSearchParams()}`;
  const [desde, setDesde] = useState<string | null>(null);
  useEffect(() => {
    let espera = 0;
    let limite = 0;
    const comecar = () => {
      const origem = location.pathname + location.search;
      clearTimeout(espera);
      clearTimeout(limite);
      espera = window.setTimeout(() => {
        if (location.pathname + location.search !== origem) return;
        setDesde(tela);
        limite = window.setTimeout(() => setDesde(null), 8000); // navegação cancelada não deixa a gota presa
      }, 200);
    };
    addEventListener("frotta:navegando", comecar);
    return () => {
      removeEventListener("frotta:navegando", comecar);
      clearTimeout(espera);
      clearTimeout(limite);
    };
  }, [tela]);
  if (desde !== tela) return null;
  return (
    <div className="carregando" role="status">
      <svg viewBox="18 7 64 90" width="56" height="78" fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="gota" pathLength={1} stroke="currentColor" d="M50,12 C50,12 24,44 24,62 A26,26 0 0 0 76,62 C76,44 50,12 50,12 Z" />
        <path className="sinal" pathLength={1} stroke="#F2A93B" d="M38,62 L47,71 L63,54" />
      </svg>
      <span>Carregando…</span>
    </div>
  );
}
