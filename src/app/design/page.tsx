import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Botao } from "@/ui/Botao";
import { Campo } from "@/ui/Campo";
import { Painel } from "@/ui/Painel";
import { SeletorTema } from "@/ui/SeletorTema";

export const metadata: Metadata = { title: "Componentes · FROTTA", robots: { index: false } };

// Página de apoio para conferir os componentes nos dois modos. Só existe com FROTTA_DESIGN=1.
export default function PaginaDesign() {
  if (process.env.FROTTA_DESIGN !== "1") notFound();
  return (
    <main className="mx-auto grid max-w-3xl gap-6 p-8">
      <header className="grid gap-2">
        <h1 className="text-[32px] leading-10">Componentes</h1>
        <p className="text-muted">Base visual do FROTTA, com os tokens de docs/telas/base.css.</p>
        <SeletorTema />
      </header>

      <Painel aria-labelledby="t-botoes" className="grid gap-4 p-5">
        <h2 id="t-botoes" className="text-lg leading-[26px]">Botões</h2>
        <div className="flex flex-wrap gap-3">
          <Botao>Cancelar</Botao>
          <Botao variante="principal">Salvar</Botao>
          <Botao variante="destaque">Gerar arquivos do SIM</Botao>
          <Botao variante="principal" disabled>
            Sem permissão
          </Botao>
        </div>
      </Painel>

      <Painel aria-labelledby="t-campos" className="grid gap-4 p-5">
        <h2 id="t-campos" className="text-lg leading-[26px]">Campos</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Placa" placeholder="ABC1D23" dica="Sem traço, padrão antigo ou Mercosul." />
          <Campo rotulo="Hodômetro" defaultValue="48210" erro="O hodômetro é menor que o último registrado (48.950 km). Confira o painel do veículo." />
        </div>
      </Painel>
    </main>
  );
}
