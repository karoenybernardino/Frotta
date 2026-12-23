/* eslint-disable @next/next/no-img-element -- SVG estático: next/image não otimiza. */
import type { ReactNode } from "react";
import { LinkAcessibilidade } from "@/ui/Acessibilidade";

// Quadros T01 a T03: marca à esquerda, formulário à direita.
export default function LayoutAcesso({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-[1100px] content-center items-center gap-8 px-6 py-12 min-[901px]:grid-cols-[1.15fr_.85fr] min-[901px]:gap-12">
      <div>
        <img src="/marca/frotta-logo-negativo.svg" alt="FROTTA" width={520} height={92} className="w-60 min-[901px]:w-full [[data-tema=claro]_&]:hidden" />
        <img src="/marca/frotta-logo.svg" alt="FROTTA" width={520} height={92} className="hidden w-60 min-[901px]:w-full [[data-tema=claro]_&]:block" />
        <p className="mt-5 max-w-[26ch] font-titulo text-lg leading-[26px] font-semibold min-[901px]:mt-9 min-[901px]:text-2xl min-[901px]:leading-8">
          A frota do município organizada para o TCE-CE, do abastecimento ao fechamento do mês.
        </p>
        <div className="mt-6">
          <LinkAcessibilidade />
        </div>
      </div>
      <div className="acesso w-full rounded-[14px] border border-border bg-surface p-6 min-[901px]:max-w-[440px] min-[901px]:justify-self-end min-[901px]:p-9">{children}</div>
    </main>
  );
}
