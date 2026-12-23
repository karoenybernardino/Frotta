/* eslint-disable @next/next/no-img-element -- brasão vem de rota própria, sem tamanho fixo. */
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { entidadeDoPortal } from "@/lib/portal/dados";
import { LinkAcessibilidade } from "@/ui/Acessibilidade";
import { Painel } from "@/ui/Painel";
import { SeletorTema } from "@/ui/SeletorTema";
import { Complementar } from "./Complementar";
import { Menu } from "./Menu";

export const metadata: Metadata = { title: "Transparência da frota · FROTTA" };

export default async function LayoutPortal({ children, params }: { children: ReactNode; params: Promise<{ cnpj: string }> }) {
  const { cnpj } = await params;
  const entidade = await entidadeDoPortal(cnpj);
  if (!entidade) {
    return (
      <main className="mx-auto grid max-w-[640px] gap-4 px-6 py-16">
        <Painel className="grid gap-3 p-6">
          <h1 className="text-2xl">Portal fora do ar</h1>
          <p className="text-muted">A frota não está publicada neste endereço. Para pedir uma informação, procure a ouvidoria.</p>
          <Link href="/conferir" className="underline">
            Conferir a assinatura de um documento
          </Link>
          <LinkAcessibilidade />
        </Painel>
      </main>
    );
  }
  return (
    <div className="mx-auto grid max-w-[1100px] gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center gap-3">
        <img src={`/transparencia/${cnpj}/brasao`} alt="" width={48} height={48} className="h-12 w-12 object-contain" />
        <p className="grid">
          <b className="text-lg">{entidade.nome}</b>
          <span className="text-xs text-muted">Transparência da frota</span>
        </p>
        <Menu base={`/transparencia/${cnpj}`} />
        <LinkAcessibilidade cnpj={cnpj} />
      </header>
      <main className="grid gap-5">{children}</main>
      <footer className="grid gap-3 border-t border-border pt-4 text-xs text-muted">
        <p>
          <b>Dados consultados agora no controle de frota.</b> Sem nome de motorista, CPF ou endereço de pessoa física.
        </p>
        <Complementar cnpj={cnpj} />
        {entidade.rodape && <p>{entidade.rodape}</p>}
        <div className="print:hidden">
          <SeletorTema />
        </div>
        <p>Sistema de gestão de frota FROTTA</p>
        <p>
          <Link href={`/privacidade/${cnpj}`} className="underline">
            Política de privacidade
          </Link>
        </p>
      </footer>
    </div>
  );
}
