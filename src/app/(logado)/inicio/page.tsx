import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Início · FROTTA" };

export default async function Inicio() {
  const pessoa = await exigirSessao();
  if (pessoa.tabela === "equipe") redirect("/equipe/clientes");
  return (
    <>
      <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Início</h1>
      <Painel aria-labelledby="t-inicio" className="grid gap-2 p-5">
        <h2 id="t-inicio" className="text-lg leading-[26px]">
          Olá, {pessoa.nome}
        </h2>
        <p className="text-muted">As telas chegam aos poucos. Os itens do menu sem link aparecem como “em breve”.</p>
      </Painel>
    </>
  );
}
