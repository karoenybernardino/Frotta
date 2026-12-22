import { registrarCiencia } from "@/lib/privacidade/acoes";
import { Botao } from "@/ui/Botao";
import { Painel } from "@/ui/Painel";

/** Ciência, não consentimento: a base é a função pública da entidade. */
export function Ciencia({ href, sair }: { href: string; sair: () => Promise<void> }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-[560px] content-center gap-4 px-6">
      <Painel className="grid gap-4 p-6">
        <h1 className="text-2xl">Política de privacidade</h1>
        <p>Li a política de privacidade e sei como meus dados são usados.</p>
        <a href={href} target="_blank" rel="noreferrer" className="text-accent-text underline underline-offset-4">
          Ler a política (abre em nova aba)
        </a>
        <div className="flex flex-wrap gap-2">
          <form action={registrarCiencia.bind(null, "politica")}>
            <Botao type="submit" variante="destaque">
              Estou ciente
            </Botao>
          </form>
          <form action={sair}>
            <Botao type="submit">Sair</Botao>
          </form>
        </div>
      </Painel>
    </main>
  );
}
