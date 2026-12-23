"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";

// Telas do app do motorista passando uma a uma, com o toque na tela. Dados de exemplo.
const TELAS = [
  ["site-app", "A viagem e as reservas do dia"],
  ["site-app-abastecer", "O QR que o posto lê"],
  ["site-app-estrada", "Abasteceu na estrada: registra ali"],
] as const;

export function FoneVivo() {
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    if (pausado || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const relogio = setInterval(() => setAtual((a) => (a + 1) % TELAS.length), 3500);
    return () => clearInterval(relogio);
  }, [pausado]);

  return (
    <div className="fone-vivo">
      <figure className="fone">
        <div className="trilho" style={{ translate: `${-100 * atual}% 0` }}>
          {TELAS.map(([arq, legenda], i) => (
            <img key={arq} src={`/marca/site/${arq}.jpg`} width={780} height={1560} loading="lazy" alt={`App do motorista: ${legenda}.`} aria-hidden={i !== atual} />
          ))}
        </div>
        {!pausado && <span key={atual} className="toque" aria-hidden="true" />}
      </figure>
      <p>{TELAS[atual]![1]}</p>
      <div className="controles">
        {TELAS.map(([arq, legenda], i) => (
          <button key={arq} type="button" className="ponto" aria-label={`Ver: ${legenda}`} aria-pressed={i === atual} onClick={() => { setAtual(i); setPausado(true); }} />
        ))}
        <button type="button" className="pausa" onClick={() => setPausado(!pausado)}>{pausado ? "Continuar" : "Pausar"}</button>
      </div>
    </div>
  );
}
