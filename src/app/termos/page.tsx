import type { Metadata } from "next";
import Link from "next/link";
import { empresa, empresaCompleta } from "@/lib/privacidade/politica";
import { PaginaSite } from "../SiteBase";
import { termos } from "./texto";

export const metadata: Metadata = { title: "Termos de uso · FROTTA" };

export default function Termos() {
  const e = empresa();
  return (
    <PaginaSite>
      <h1>Termos de uso</h1>
      {!empresaCompleta(e) && <p role="note" className="aviso">Rascunho, ainda não vigente. Faltam os dados da empresa.</p>}
      {termos(e).map(([titulo, paragrafos], i) => (
        <section key={titulo}>
          <h2>{i + 1}. {titulo}</h2>
          {paragrafos.map((p) => <p key={p}>{p}</p>)}
        </section>
      ))}
      <p>Sobre dados pessoais, veja a <Link href="/privacidade">Política de privacidade</Link>.</p>
    </PaginaSite>
  );
}
