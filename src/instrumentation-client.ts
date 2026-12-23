// Avisa a tela de carregamento (src/ui/Carregando.tsx) de que uma troca de tela começou.
export function onRouterTransitionStart(url: string) {
  window.dispatchEvent(new CustomEvent("frotta:navegando", { detail: url }));
}
