"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGINAS = [["", "Veículos e fornecedores"], ["/gastos", "Gastos"], ["/contratos", "Contratos"], ["/informacao", "Pedir informação e ajuda"]] as const;

export function Menu({ base }: { base: string }) {
  const atual = usePathname();
  return (
    <nav aria-label="Portal" className="flex w-full flex-wrap gap-1 print:hidden">
      {PAGINAS.map(([rota, rotulo]) => (
        <Link key={rota} href={base + rota} aria-current={atual === base + rota ? "page" : undefined}
          className="rounded-[10px] px-3 py-2 text-[13px] font-medium hover:bg-surface-2 aria-[current=page]:bg-surface-2 aria-[current=page]:underline">
          {rotulo}
        </Link>
      ))}
      <Link href="/conferir" className="rounded-[10px] px-3 py-2 text-[13px] font-medium hover:bg-surface-2">
        Conferir assinatura
      </Link>
    </nav>
  );
}
