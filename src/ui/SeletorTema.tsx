"use client";

import { useSyncExternalStore } from "react";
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
