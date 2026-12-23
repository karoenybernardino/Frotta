"use client";

import { useRef, useState, type InputHTMLAttributes } from "react";

// Campo de data ou mês com calendário do próprio sistema: o do navegador não aceita desenho.
// O <input> continua sendo o nativo (digitação, validação e envio); só o calendário é nosso.
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const dois = (n: number) => String(n).padStart(2, "0");
const texto = (ano: number, mes: number, dia?: number) => `${ano}-${dois(mes + 1)}${dia ? `-${dois(dia)}` : ""}`;
const BOTAO = "grid min-h-9 cursor-pointer place-items-center rounded-lg text-[13px] hover:bg-surface-2 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-accent-contraste";

export function EntradaData({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const soMes = props.type === "month";
  const campo = useRef<HTMLInputElement>(null);
  const [aberto, setAberto] = useState<{ ano: number; mes: number; atual: string } | null>(null);
  const min = String(props.min ?? "");
  const max = String(props.max ?? "");
  const fora = (v: string) => (min !== "" && v < min) || (max !== "" && v > max);

  function abrir() {
    const atual = campo.current?.value ?? "";
    const [a, m] = atual.split("-").map(Number);
    const hoje = new Date();
    setAberto(aberto ? null : { ano: a || hoje.getFullYear(), mes: m ? m - 1 : hoje.getMonth(), atual });
  }
  function escolher(v: string) {
    const input = campo.current!;
    // Pelo setter do próprio navegador, para o React perceber a mudança.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, v);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    setAberto(null);
    input.focus();
  }
  const andar = (passo: number) => setAberto((v) => {
    if (!v) return v;
    const d = new Date(v.ano, v.mes + passo, 1);
    return { ...v, ano: d.getFullYear(), mes: d.getMonth() };
  });

  return (
    <div
      className="relative"
      onKeyDown={(e) => e.key === "Escape" && setAberto(null)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setAberto(null)}
    >
      <input {...props} ref={campo} className={`data-propria pr-11 ${className}`} />
      <button type="button" aria-label="Abrir calendário" aria-expanded={!!aberto} disabled={props.disabled || props.readOnly} onClick={abrir} className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16v15H4zM4 10h16M8 3v5M16 3v5" />
        </svg>
      </button>
      {aberto && (
        // preventDefault no clique: o foco fica no campo ou no botão, e o calendário não fecha antes da hora.
        <div role="group" aria-label="Calendário" onMouseDown={(e) => e.preventDefault()} className="absolute top-[calc(100%+6px)] left-0 z-20 grid w-[272px] gap-2 rounded-[14px] border border-border bg-surface p-3 text-text shadow-[0_18px_40px_-16px_var(--sombra)]">
          <div className="flex items-center justify-between gap-2">
            <button type="button" aria-label={soMes ? "Ano anterior" : "Mês anterior"} className={`${BOTAO} size-9`} onClick={() => andar(soMes ? -12 : -1)}>‹</button>
            <strong className="text-sm first-letter:uppercase">{soMes ? aberto.ano : `${MESES[aberto.mes]} de ${aberto.ano}`}</strong>
            <button type="button" aria-label={soMes ? "Próximo ano" : "Próximo mês"} className={`${BOTAO} size-9`} onClick={() => andar(soMes ? 12 : 1)}>›</button>
          </div>
          {soMes ? (
            <div className="grid grid-cols-3 gap-1">
              {MESES.map((nome, m) => (
                <button key={nome} type="button" className={BOTAO} aria-pressed={aberto.atual === texto(aberto.ano, m)} disabled={fora(texto(aberto.ano, m))} onClick={() => escolher(texto(aberto.ano, m))}>
                  {nome.slice(0, 3)}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-0.5 text-center">
              {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
                <span key={i} aria-hidden="true" className="py-1 text-[11px] font-semibold text-muted">{d}</span>
              ))}
              {Array.from({ length: new Date(aberto.ano, aberto.mes, 1).getDay() }, (_, i) => <span key={`v${i}`} />)}
              {Array.from({ length: new Date(aberto.ano, aberto.mes + 1, 0).getDate() }, (_, i) => {
                const v = texto(aberto.ano, aberto.mes, i + 1);
                return (
                  <button key={v} type="button" className={BOTAO} aria-label={`${i + 1} de ${MESES[aberto.mes]} de ${aberto.ano}`} aria-pressed={aberto.atual === v} disabled={fora(v)} onClick={() => escolher(v)}>
                    {i + 1}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
