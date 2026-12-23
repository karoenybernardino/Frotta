"use client";

import { useEffect, useRef, useState } from "react";

// As bolinhas acendem conforme a tela desce; com o mouse, vão até o passo apontado.
export function Caminho({ passos }: { passos: readonly (readonly string[])[] }) {
  const lista = useRef<HTMLOListElement>(null);
  const [rolado, setRolado] = useState(0);
  const [apontado, setApontado] = useState<number | null>(null);
  const ativo = apontado ?? rolado;

  useEffect(() => {
    const medir = () => {
      const r = lista.current!.getBoundingClientRect();
      // Começa quando a lista entra pela parte de baixo e termina antes de sair por cima.
      const andado = (innerHeight * 0.85 - r.top) / Math.max(innerHeight * 0.55, r.height);
      setRolado(Math.min(passos.length - 1, Math.max(0, Math.floor(andado * passos.length))));
    };
    medir();
    addEventListener("scroll", medir, { passive: true });
    addEventListener("resize", medir);
    return () => {
      removeEventListener("scroll", medir);
      removeEventListener("resize", medir);
    };
  }, [passos.length]);

  return (
    <ol ref={lista} className="caminho" onMouseLeave={() => setApontado(null)}>
      {passos.map(([t, d, codigo], i) => (
        <li key={t} className={`${i <= ativo ? "feito" : ""} ${i < ativo ? "passou" : ""}`} onMouseEnter={() => setApontado(i)}>
          <h3>{t}</h3>
          <p>{d}</p>
          {codigo && <code>{codigo}</code>}
        </li>
      ))}
    </ol>
  );
}
