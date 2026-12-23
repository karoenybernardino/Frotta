"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";

// Os passos descem a tela e o celular ao lado troca junto. Telas do app com dados de exemplo.
const PASSOS = [
  ["site-app", "Vê a viagem e as reservas", "O guarda registra a saída e o motorista vê no celular o veículo, o destino e o que vem depois."],
  ["site-app-abastecer", "Mostra o QR ao posto", "O frentista lê o código, confere o limite e confirma os litros. O QR vale uma vez."],
  ["site-app-estrada", "Abasteceu na estrada, registra ali", "Informa o posto, o hodômetro e os litros e manda a foto do comprovante. O gestor confere."],
] as const;

export function Jornada() {
  const lista = useRef<HTMLOListElement>(null);
  const [atual, setAtual] = useState(0);

  useEffect(() => {
    // O passo da vez é o que está mais perto do meio da tela.
    const medir = () => {
      const meio = innerHeight / 2;
      const longe = [...lista.current!.children].map((li) => {
        const r = li.getBoundingClientRect();
        return Math.abs(r.top + r.height / 2 - meio);
      });
      setAtual(longe.indexOf(Math.min(...longe)));
    };
    medir();
    addEventListener("scroll", medir, { passive: true });
    addEventListener("resize", medir);
    return () => {
      removeEventListener("scroll", medir);
      removeEventListener("resize", medir);
    };
  }, []);

  const tela = (arq: string, titulo: string) => (
    <img src={`/marca/site/${arq}.jpg`} width={780} height={1560} loading="lazy" alt={`App do motorista: ${titulo.toLowerCase()}.`} />
  );

  return (
    <div className="jornada">
      <ol ref={lista}>
        {PASSOS.map(([arq, titulo, texto], i) => (
          <li key={arq} className={i === atual ? "vez" : ""}>
            <div className="cartao">
              <span aria-hidden="true">{i + 1}</span>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </div>
            <figure className="fone no-celular">{tela(arq, titulo)}</figure>
          </li>
        ))}
      </ol>
      <div className="preso">
        <figure className="fone">
          {PASSOS.map(([arq, titulo], i) => (
            <div key={arq} className={i === atual ? "vez" : ""} aria-hidden={i !== atual}>{tela(arq, titulo)}</div>
          ))}
        </figure>
      </div>
    </div>
  );
}
