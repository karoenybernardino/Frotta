import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Botao } from "@/ui/Botao";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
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

      <Painel aria-labelledby="t-selecoes" className="grid gap-4 p-5">
        <h2 id="t-selecoes" className="text-lg leading-[26px]">Seleções e formulário</h2>
        <form action="/design" className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Escolha rotulo="Documento" name="documento" defaultValue="">
              <option value="">Escolha</option>
              <option value="1">Termo de cessão, 2026/014 v1</option>
              <option value="2">Autorização de viagem, 2026/022 v2</option>
              <option value="3">Laudo de vistoria, 2026/031 v1</option>
            </Escolha>
            <Campo rotulo="Assinar até" name="prazo" type="date" />
          </div>
          <fieldset className="grid gap-2">
            <legend className="text-xs font-semibold">Quem assina</legend>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 text-[13px]"><input type="checkbox" name="assinantes" defaultChecked />Marta Alves</label>
              <label className="inline-flex items-center gap-2 text-[13px]"><input type="checkbox" name="assinantes" />João Sousa</label>
              <label className="inline-flex items-center gap-2 text-[13px]"><input type="checkbox" name="assinantes" disabled />Sem acesso</label>
            </div>
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="text-xs font-semibold">Urgência</legend>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 text-[13px]"><input type="radio" name="urgencia" defaultChecked />Normal</label>
              <label className="inline-flex items-center gap-2 text-[13px]"><input type="radio" name="urgencia" />Urgente</label>
            </div>
          </fieldset>
          <label className="grid gap-1.5 text-xs font-semibold">
            Recado
            <textarea name="recado" rows={3} />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold">
            Anexo
            <input type="file" name="anexo" />
          </label>
          <Botao type="submit" variante="destaque" className="min-h-12 text-sm">Enviar para assinatura</Botao>
        </form>
      </Painel>
    </main>
  );
}
