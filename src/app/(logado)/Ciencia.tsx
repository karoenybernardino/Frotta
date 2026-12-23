import { aceitarDocumentos } from "@/lib/privacidade/acoes";
import { Botao } from "@/ui/Botao";
import { Painel } from "@/ui/Painel";

const LINK = "text-accent-text underline underline-offset-4";

/** Ciência, não consentimento: a base é a função pública da entidade. */
export function Ciencia({ href, sair }: { href: string; sair: () => Promise<void> }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-[560px] content-center gap-4 px-6">
      <Painel className="grid gap-4 p-6">
        <h1 className="text-2xl leading-8">Antes de começar</h1>
        <p>Leia os dois documentos. Você confirma uma vez e eles não aparecem de novo, a não ser que mudem.</p>
        <ul className="grid gap-2">
          <li><a href="/termos" target="_blank" rel="noreferrer" className={LINK}>Termos de uso (abre em nova aba)</a></li>
          <li><a href={href} target="_blank" rel="noreferrer" className={LINK}>Política de privacidade (abre em nova aba)</a></li>
        </ul>
        <form action={aceitarDocumentos} className="grid gap-4">
          <label className="flex items-start gap-2">
            <input type="checkbox" name="li" value="sim" required className="mt-1" />
            Li os Termos de uso e a Política de privacidade e sei como meus dados são usados.
          </label>
          <Botao type="submit" variante="destaque">Li e confirmo</Botao>
        </form>
        <form action={sair}>
          <Botao type="submit" className="w-full">Sair</Botao>
        </form>
      </Painel>
    </main>
  );
}
