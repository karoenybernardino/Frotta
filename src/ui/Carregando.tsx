"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

// Tela de carregamento da marca: a gota se desenha e o sinal âmbar aparece (MARCA-FROTTA.md).
// Fica por cima da tela atual, sem trocar o conteúdo. Entra em toda troca de tela e dura no mínimo
// o mesmo tempo, para não variar entre uma tela e outra.
const MINIMO_MS = 900;

export function Carregando() {
  const tela = `${usePathname()}?${useSearchParams()}`;
  const [inicio, setInicio] = useState<number | null>(null);
  const [origem, setOrigem] = useState(tela);
  useEffect(() => {
    const comecar = (e: Event) => {
      const destino = new URL((e as CustomEvent<string>).detail, location.href);
      if (destino.pathname + destino.search === location.pathname + location.search) return;
      setOrigem(tela);
      setInicio(Date.now());
    };
    addEventListener("frotta:navegando", comecar);
    return () => removeEventListener("frotta:navegando", comecar);
  }, [tela]);
  useEffect(() => {
    if (inicio === null) return;
    // Tela nova pronta: espera completar o mínimo. Sem tela nova, o limite não deixa a gota presa.
    const prazo = tela === origem ? 8000 : MINIMO_MS;
    const fim = window.setTimeout(() => setInicio(null), Math.max(0, inicio + prazo - Date.now()));
    return () => clearTimeout(fim);
  }, [inicio, tela, origem]);
  if (inicio === null) return null;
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
