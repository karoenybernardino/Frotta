export type Tema = "claro" | "escuro";
export type Preferencia = Tema | "aparelho";
export const CHAVE_TEMA = "frotta-tema";

// Escuro é o padrão do web (DESIGN_SYSTEM.md, 02). Sem dependências: vira texto no script do <head>.
export function resolverTema(gravado: string | null, aparelhoEscuro: boolean): Tema {
  if (gravado === "claro" || gravado === "escuro") return gravado;
  if (gravado === "aparelho") return aparelhoEscuro ? "escuro" : "claro";
  return "escuro";
}

// Roda antes da primeira pintura. localStorage ou matchMedia bloqueados não quebram: fica no escuro.
export const scriptTema = `(function(){var r=${resolverTema.toString()};var g=null,e=false;try{g=localStorage.getItem("${CHAVE_TEMA}")}catch(x){}try{e=matchMedia("(prefers-color-scheme: dark)").matches}catch(x){}document.documentElement.setAttribute("data-tema",r(g,e))})()`;
