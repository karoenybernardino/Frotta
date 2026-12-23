import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { entrarDemo } from "@/lib/demo/acoes";
import { PERFIS_DEMO } from "@/lib/demo/perfis";

export const metadata: Metadata = { title: "Demonstração · FROTTA" };

export default async function Demonstracao({ searchParams }: PageProps<"/demo">) {
  if (process.env.FROTTA_DEMO !== "1") notFound();
  const { erro } = await searchParams;

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl">Demonstração</h1>
      <p className="text-sm text-muted">Escolha um perfil para navegar numa prefeitura fictícia, sem senha. Não digite dados reais.</p>
      {erro && (
        <p role="alert" className="text-sm text-erro">
          Não foi possível abrir a demonstração. Confira se a prefeitura fictícia já foi criada.
        </p>
      )}
      <form action={entrarDemo} className="grid gap-2">
        {Object.entries(PERFIS_DEMO).map(([papel, p]) => (
          <button key={papel} type="submit" name="perfil" value={papel} className="grid cursor-pointer gap-0.5 rounded-[10px] border border-border-forte px-4 py-3 text-left hover:bg-surface-2">
            <span className="font-semibold">{p.rotulo}</span>
            <span className="text-[13px] text-muted">{p.resumo}</span>
          </button>
        ))}
      </form>
      <Link href="/entrar" className="text-[13px] text-accent-text underline underline-offset-4">
        Entrar com código e senha
      </Link>
    </div>
  );
}
