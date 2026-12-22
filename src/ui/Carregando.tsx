// Tela de carregamento da marca: a gota se desenha e o sinal âmbar aparece (MARCA-FROTTA.md).
export function Carregando() {
  return (
    <div className="carregando" role="status">
      <svg viewBox="18 7 64 90" width="56" height="78" fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="gota" pathLength={1} stroke="currentColor" d="M50,12 C50,12 24,44 24,62 A26,26 0 0 0 76,62 C76,44 50,12 50,12 Z" />
        <path className="sinal" pathLength={1} stroke="#F2A93B" d="M38,62 L47,71 L63,54" />
      </svg>
      <span>Carregando…</span>
    </div>
  );
}
