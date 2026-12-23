import { aceitarDocumentos } from "@/lib/privacidade/acoes";
import { Botao } from "@/ui/Botao";
import { Painel } from "@/ui/Painel";

const LINK = "text-accent-text underline underline-offset-4";

type Secao = { titulo: string; textos: string[] };

function Documento({ nome, href, secoes }: { nome: string; href: string; secoes: Secao[] }) {
  return (
    <section className="grid gap-1.5">
      <h2 className="text-sm font-semibold">{nome}</h2>
      <div tabIndex={0} role="region" aria-label={nome} className="grid max-h-56 gap-3 overflow-y-auto rounded-[10px] border border-border-forte bg-surface-2 p-4 text-[13px] leading-5">
        {secoes.map((s) => (
          <div key={s.titulo} className="grid gap-1">
            <h3 className="font-semibold">{s.titulo}</h3>
            {s.textos.map((t) => <p key={t} className="break-words">{t}</p>)}
          </div>
        ))}
      </div>
      <a href={href} target="_blank" rel="noreferrer" className={`text-xs ${LINK}`}>Abrir {nome} em outra aba</a>
    </section>
  );
}

/** Ciência, não consentimento: a base é a função pública da entidade. */
export function Ciencia({ href, sair, termos, politica }: { href: string; sair: () => Promise<void>; termos: Secao[]; politica: Secao[] }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-[680px] content-center gap-4 px-4 py-8">
      <Painel className="grid gap-4 p-6">
        <h1 className="text-2xl leading-8">Antes de começar</h1>
        <p>Leia os dois documentos. Você confirma uma vez e eles não aparecem de novo, a não ser que mudem.</p>
        <Documento nome="Termos de uso" href="/termos" secoes={termos} />
        <Documento nome="Política de privacidade" href={href} secoes={politica} />
        <form action={aceitarDocumentos} className="grid gap-4">
          <label className="flex items-start gap-2">
            <input type="checkbox" name="li" value="sim" required className="mt-1" />
            Li os Termos de uso e a Política de privacidade e sei como meus dados são usados.
          </label>
          <Botao type="submit" variante="destaque" className="min-h-12 w-full text-sm">Li e confirmo</Botao>
        </form>
        <form action={sair}>
          <Botao type="submit" className="min-h-12 w-full text-sm">Sair</Botao>
        </form>
      </Painel>
    </main>
  );
}
