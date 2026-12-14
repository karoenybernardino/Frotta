import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarFornecedor } from "@/lib/frota/acoes-apoio";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposFornecedor } from "../CamposFornecedor";

export const metadata: Metadata = { title: "Novo fornecedor · FROTTA" };

export default async function NovoFornecedor() {
  await exigirPapel("gestor_geral");
  return (
    <>
      <Cabecalho titulo="Novo fornecedor" texto="Depois de salvar, registre o contrato e os anexos na ficha.">
        <Link href="/fornecedores" className={LINK_NORMAL}>
          Cancelar
        </Link>
      </Cabecalho>
      <Painel aria-label="Dados do fornecedor" className="p-5">
        <Formulario acao={salvarFornecedor} botao="Salvar fornecedor">
          <CamposFornecedor />
        </Formulario>
      </Painel>
    </>
  );
}
