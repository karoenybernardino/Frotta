import type { Metadata } from "next";
import Link from "next/link";
import { empresa } from "@/lib/privacidade/politica";
import { Painel } from "@/ui/Painel";
import { SeletorTema } from "@/ui/SeletorTema";

export const metadata: Metadata = { title: "Acessibilidade · FROTTA" };

export default async function Acessibilidade({ searchParams }: { searchParams: Promise<{ cnpj?: string }> }) {
  const { cnpj = "" } = await searchParams;
  const portal = /^\d{14}$/.test(cnpj) ? `/transparencia/${cnpj}/informacao` : null;
  return (
    <main className="mx-auto grid max-w-[760px] gap-5 px-4 py-8">
      <h1 className="text-[28px] leading-9">Acessibilidade</h1>
      <Painel className="grid gap-3 p-5">
        <h2 className="text-lg">O que o sistema oferece</h2>
        <ul className="grid list-disc gap-1 pl-5">
          <li>Uso pelo teclado, com o foco sempre visível (teclas Tab, Shift+Tab, Enter e Espaço).</li>
          <li>Tema claro e tema escuro, com contraste conferido.</li>
          <li>Campos com rótulo e avisos de erro em texto, para leitores de tela.</li>
          <li>Zoom do navegador para aumentar o texto.</li>
        </ul>
        <p>As telas passam por uma verificação automática. Ela não encontra tudo: se algo não funcionar para você, avise.</p>
      </Painel>
      <Painel className="grid gap-3 p-5">
        <h2 className="text-lg">Contato</h2>
        {portal && (
          <p>
            Para a Prefeitura ou Câmara:{" "}
            <Link href={portal} className="underline">
              envie o seu pedido pelo portal
            </Link>
            .
          </p>
        )}
        <p>Para o FROTTA: {empresa().email || "a definir"}.</p>
      </Painel>
      <SeletorTema />
    </main>
  );
}
