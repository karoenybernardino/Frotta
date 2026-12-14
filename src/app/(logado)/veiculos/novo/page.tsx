import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarVeiculo } from "@/lib/frota/acoes-veiculo";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Formulario } from "@/ui/Formulario";
import { CamposVeiculo } from "../CamposVeiculo";

export const metadata: Metadata = { title: "Novo veículo · FROTTA" };

export default async function NovoVeiculo() {
  await exigirPapel("gestor_geral");
  return (
    <>
      <Cabecalho titulo="Novo veículo" texto="Copie o CRLV. Fotos, documento e anexos entram na ficha, depois de salvar.">
        <Link href="/veiculos" className={LINK_NORMAL}>
          Cancelar
        </Link>
      </Cabecalho>
      <Formulario acao={salvarVeiculo} botao="Salvar veículo">
        <CamposVeiculo />
      </Formulario>
    </>
  );
}
