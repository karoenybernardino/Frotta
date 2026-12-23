// Carro visto de cima, apontando para o norte: gira conforme a direção. Usado na Frota ao vivo e na demonstração do site.
export const COR_CARRO = { andando: "#22e0f0", parado: "#ffc53d", sem_sinal: "#9aa7b5" } as const;
export const carro = (cor: string) =>
  `<svg viewBox="0 0 24 44" width="22" height="40" aria-hidden="true"><rect x="2" y="1" width="20" height="42" rx="9" fill="${cor}" stroke="#04182e" stroke-width="2"/><path d="M5 13q7-5 14 0l-2 6H7z" fill="#04182e"/><path d="M7 31h10l2 6q-7 3-14 0z" fill="#04182e"/></svg>`;

// O crédito do mapa é obrigatório (licença do OpenStreetMap): fica fechado no botão ⓘ, não some.
export function recolherCredito(caixa: HTMLElement) {
  const credito = caixa.querySelector(".maplibregl-ctrl-attrib");
  credito?.classList.remove("maplibregl-compact-show");
  credito?.removeAttribute("open");
}
