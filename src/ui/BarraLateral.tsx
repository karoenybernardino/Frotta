"use client";

/* eslint-disable @next/next/no-img-element -- SVG estático: next/image não otimiza. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icone } from "./Icone";
import { MENU, type Entrada, type ItemMenu } from "./menu";
import { fechaAoSair } from "./popover";

export const ID_BARRA = "barra-lateral";

const ITEM = "flex min-h-[clamp(28px,4.2vh,44px)] w-full items-center gap-3 rounded-[9px] px-2.5 text-[13px] leading-[18px] max-[961px]:min-h-11";
const SUBITEM = "flex min-h-[clamp(20px,2.9vh,36px)] items-center rounded-lg px-2.5 text-[13px] max-[961px]:min-h-11";
const ATUAL = "bg-surface-2 font-medium";

function Rotulo({ nome, emBreve }: { nome: string; emBreve: boolean }) {
  return (
    <span className="min-w-0 flex-1">
      {nome}
      {emBreve && <span className="sr-only"> (em breve)</span>}
    </span>
  );
}

function Destino({ item, atual, classe, children }: { item: ItemMenu; atual: boolean; classe: string; children: React.ReactNode }) {
  if (!item.href)
    return (
      <span className={`${classe} cursor-default text-muted`} title="Em breve">
        {children}
      </span>
    );
  return (
    <Link href={item.href} aria-current={atual ? "page" : undefined} className={`${classe} hover:bg-surface-2 ${atual ? ATUAL : "text-muted"}`}>
      {children}
    </Link>
  );
}

function Linha({ entrada, caminho }: { entrada: Entrada; caminho: string | null }) {
  const atual = !!entrada.href && entrada.href === caminho;
  const icone = <Icone nome={entrada.icone} className={`size-[22px] ${atual ? "text-accent-text" : ""}`} />;
  if (!entrada.itens)
    return (
      <li>
        <Destino item={entrada} atual={atual} classe={ITEM}>
          {icone}
          <Rotulo nome={entrada.nome} emBreve={!entrada.href} />
        </Destino>
      </li>
    );
  return (
    <li>
      <details className="group" open={entrada.itens.some((i) => i.href === caminho) || undefined}>
        <summary className={`${ITEM} cursor-pointer list-none text-muted hover:bg-surface-2 hover:text-text [&::-webkit-details-marker]:hidden`}>
          {icone}
          <span className="min-w-0 flex-1">{entrada.nome}</span>
          <Icone nome="baixo" className="size-3.5 group-open:rotate-180" />
        </summary>
        <ul className="my-1 ml-5 border-l border-border pl-3.5">
          {entrada.itens.map((i) => (
            <li key={i.nome}>
              <Destino item={i} atual={i.href === caminho} classe={SUBITEM}>
                <Rotulo nome={i.nome} emBreve={!i.href} />
              </Destino>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

// Computador: sempre aberta, 264 px. Até 960 px vira gaveta (popover nativo, aberta pelo botão do topo).
export function BarraLateral({ inicio, menu = MENU }: { inicio: string; menu?: Entrada[] }) {
  const caminho = usePathname();
  const barra = useRef<HTMLElement>(null);

  useEffect(() => {
    // Alargou a janela com a gaveta aberta: fecha, para o fundo escuro não ficar na tela.
    const largo = window.matchMedia?.("(min-width: 961px)");
    const fechar = () => largo?.matches && barra.current?.matches(":popover-open") && barra.current.hidePopover();
    largo?.addEventListener("change", fechar);
    return () => largo?.removeEventListener("change", fechar);
  }, []);

  return (
    <aside
      ref={barra}
      id={ID_BARRA}
      popover="auto"
      aria-label="Barra lateral"
      onBlur={fechaAoSair}
      onToggle={(e) => {
        if (e.newState === "open") e.currentTarget.querySelector("a")?.focus();
      }}
      className="cores-logo fixed inset-y-0 right-auto left-0 z-30 m-0 h-full w-[280px] flex-col overflow-y-auto border-r border-border bg-surface px-3 pt-4 pb-3 text-text [scrollbar-width:none] backdrop:bg-[var(--veu)] open:flex min-[961px]:flex min-[961px]:w-[264px] print:hidden!"
    >
      <Link href={inicio} aria-label="FROTTA, início" className="block border-b border-border pb-3.5 pl-2">
        <img src="/marca/frotta-logo-negativo.svg" alt="" width={112} height={19} />
      </Link>
      <nav aria-label="Menu principal" className="pt-2">
        <ul className="grid gap-[clamp(2px,.5vh,8px)]">
          {menu.map((e) => (e.href === "/inicio" ? { ...e, href: inicio } : e)).map((entrada) => (
            <Linha key={entrada.nome} entrada={entrada} caminho={caminho} />
          ))}
        </ul>
        <hr className="mx-1.5 my-[clamp(4px,1.4vh,20px)] border-border" />
        <span className={`${ITEM} cursor-default text-muted`} title="Em breve">
          <Icone nome="lupa" className="size-[22px]" />
          <Rotulo nome="Buscar" emBreve />
        </span>
      </nav>
    </aside>
  );
}
