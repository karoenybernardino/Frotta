"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CHAVE_TEMA, resolverTema, type Preferencia } from "@/lib/tema";

const OPCOES: [Preferencia, string][] = [
  ["claro", "Claro"],
  ["escuro", "Escuro"],
  ["aparelho", "Seguir o aparelho"],
];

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

export function SeletorTema() {
  const atual = useSyncExternalStore(assinarTema, lerGravado, () => "escuro" as Preferencia);

  return (
    <fieldset>
      <legend>Tema</legend>
      {OPCOES.map(([valor, rotulo]) => (
        <label key={valor} className="mr-4">
          <input type="radio" name="tema" value={valor} checked={atual === valor} onChange={() => escolherTema(valor)} /> {rotulo}
        </label>
      ))}
    </fieldset>
  );
}
