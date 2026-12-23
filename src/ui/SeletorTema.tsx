"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CHAVE_TEMA, resolverTema, type Preferencia } from "@/lib/tema";
import { Icone } from "./Icone";

function lerGravado(): Preferencia {
  try {
    const g = localStorage.getItem(CHAVE_TEMA);
    return g === "claro" || g === "escuro" || g === "aparelho" ? g : "escuro";
  } catch {
    return "escuro";
  }
}

const ouvintes = new Set<() => void>();
export const assinarTema = (f: () => void) => (ouvintes.add(f), () => ouvintes.delete(f));

export function escolherTema(p: Preferencia) {
  try {
    localStorage.setItem(CHAVE_TEMA, p);
  } catch {
    // Navegador sem armazenamento: vale só nesta página.
  }
  const escuro = matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.setAttribute("data-tema", resolverTema(p, escuro));
  ouvintes.forEach((f) => f());
}

// O <html> sai do servidor com data-tema="escuro". Se o React refizer a árvore no cliente
// (erro de hidratação), o atributo volta ao escuro; este efeito reaplica a escolha gravada.
export function ManterTema() {
  useEffect(() => {
    document.documentElement.setAttribute("data-tema", resolverTema(lerGravado(), matchMedia("(prefers-color-scheme: dark)").matches));
  }, []);
  return null;
}

// Um botão só, como no LicCONT: mostra o tema para o qual vai trocar.
export function SeletorTema() {
  const escuro = useSyncExternalStore(assinarTema, () => document.documentElement.getAttribute("data-tema"), () => "escuro") !== "claro";

  return (
    <button
      type="button"
      className="grid size-11 cursor-pointer place-items-center rounded-full border border-current"
      aria-label={escuro ? "Ativar tema claro" : "Ativar tema escuro"}
      title={escuro ? "Tema claro" : "Tema escuro"}
      onClick={() => escolherTema(escuro ? "claro" : "escuro")}
    >
      <Icone nome={escuro ? "sol" : "lua"} />
    </button>
  );
}
