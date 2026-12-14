import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarCessao } from "@/lib/frota/acoes-contratos";
import { veiculosDoVinculo } from "@/lib/frota/veiculos-por-vinculo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposCessao } from "../CamposCessao";

export const metadata: Metadata = { title: "Novo termo de cessão · FROTTA" };

export default async function NovaCessao({ searchParams }: { searchParams: Promise<{ veiculo?: string }> }) {
  await exigirPapel("gestor_geral");
  const veiculos = await veiculosDoVinculo((await clienteSessao())!, "C");
  return (
    <>
      <Cabecalho titulo="Novo termo de cessão" texto="O veículo precisa estar cadastrado com o vínculo Cedido.">
        <Link href="/cedidos" className={LINK_NORMAL}>
          Cancelar
        </Link>
      </Cabecalho>
      <Painel aria-label="Dados do termo" className="p-5">
        <Formulario acao={salvarCessao} botao="Salvar termo">
          <Escolha rotulo="Veículo" name="veiculo_id" required defaultValue={(await searchParams).veiculo ?? ""}>
            <option value="" disabled>
              Escolha
            </option>
            {veiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nome}
              </option>
            ))}
          </Escolha>
          <CamposCessao />
        </Formulario>
      </Painel>
    </>
  );
}
