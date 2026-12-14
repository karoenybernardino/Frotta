import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarLocacao } from "@/lib/frota/acoes-contratos";
import { veiculosDoVinculo } from "@/lib/frota/veiculos-por-vinculo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposLocacao } from "../CamposLocacao";

export const metadata: Metadata = { title: "Novo contrato de locação · FROTTA" };

export default async function NovaLocacao({ searchParams }: { searchParams: Promise<{ veiculo?: string }> }) {
  await exigirPapel("gestor_geral");
  const veiculos = await veiculosDoVinculo((await clienteSessao())!, "L");
  return (
    <>
      <Cabecalho titulo="Novo contrato de locação" texto="O veículo precisa estar cadastrado com o vínculo Locado.">
        <Link href="/locados" className={LINK_NORMAL}>
          Cancelar
        </Link>
      </Cabecalho>
      <Painel aria-label="Dados do contrato" className="p-5">
        <Formulario acao={salvarLocacao} botao="Salvar contrato">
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
          <CamposLocacao />
        </Formulario>
      </Painel>
    </>
  );
}
