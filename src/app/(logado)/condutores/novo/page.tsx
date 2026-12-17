import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarCondutor } from "@/lib/condutores/acoes";
import { opcoes } from "@/lib/uso/dados";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposCondutor } from "../CamposCondutor";

export const metadata: Metadata = { title: "Novo condutor · FROTTA" };

export default async function NovoCondutor() {
  await exigirPapel("gestor_geral");
  const { unidades, usuarios } = await opcoes();
  return (
    <>
      <Cabecalho titulo="Novo condutor" texto="CPF, RG e CNH ficam protegidos: a lista mostra só parte deles.">
        <Link href="/condutores" className={LINK_NORMAL}>
          Voltar à lista
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          Dados do condutor
        </h2>
        <Formulario acao={salvarCondutor} botao="Cadastrar condutor" variante="destaque">
          <CamposCondutor unidades={unidades} usuarios={usuarios} />
        </Formulario>
      </Painel>
    </>
  );
}
