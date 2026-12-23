// Traços dos quadros (docs/telas/moldura.js).
const TRACOS = {
  inicio: "M3 11 12 4l9 7v9H3zM9 20v-6h6v6",
  certo: "M5 13l4 4L19 7",
  frota: "M5 11l2-5h10l2 5M3 11h18v6H3zM7 17v2M17 17v2M7 14h.01M17 14h.01",
  condutor: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6",
  uso: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  bomba: "M4 20V5h9v15M3 20h11M6 8h5v4H6zM13 10h3v6a2 2 0 0 0 4 0V9l-3-3",
  chave: "M14 7a4 4 0 0 1 5-4l-2 3 2 2 3-2a4 4 0 0 1-5 5L8 20a2 2 0 0 1-3-3l9-8z",
  multa: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6",
  tanque: "M6 7c0-5 12-5 12 0v10c0 5-12 5-12 0zM6 7c0 4 12 4 12 0M6 12c0 4 12 4 12 0",
  escola: "M4 6h14l2 5v6H4zM4 11h16M9 6v5M14 6v5M7 17v2M17 17v2",
  doc: "M6 3h9l4 4v14H6zM14 3v5h5",
  sim: "M4 4h16v16H4zM8 9h8M8 13h4M14 15l2 2 3-4",
  rel: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
  lupa: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5",
  sino: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20h4",
  engr: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  ajuda: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01",
  sol: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1",
  lua: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z",
  menu: "M4 7h16M4 12h16M4 17h16",
  baixo: "M6 9l6 6 6-6",
  entrar: "M14 4h5v16h-5M10 8l4 4-4 4M14 12H3",
  sair: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
} as const;

export type NomeIcone = keyof typeof TRACOS;

export function Icone({ nome, className = "size-5" }: { nome: NomeIcone; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`flex-none fill-none stroke-current stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round] ${className}`}
    >
      <path d={TRACOS[nome]} />
    </svg>
  );
}
