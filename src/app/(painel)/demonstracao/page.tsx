import type { Metadata } from "next";
import Link from "next/link";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Demonstração · FROTTA", robots: { index: false } };

export default function PaginaDemonstracao() {
  return (
    <>
      <header>
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Início</h1>
        <p className="mt-1.5 max-w-[70ch] text-muted">Demonstração da barra lateral, do topo e do menu da conta. Os dados são fictícios.</p>
      </header>
      <Painel aria-labelledby="t-demo" className="grid gap-2 p-5">
        <h2 id="t-demo" className="text-lg leading-[26px]">As telas chegam aos poucos</h2>
        <p className="text-muted">Os itens do menu sem link ainda não existem e aparecem como “em breve”.</p>
        <Link href="/" className="text-accent-text underline underline-offset-4">
          Ir para a página inicial
        </Link>
      </Painel>
    </>
  );
}
