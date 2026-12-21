import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { GRUPOS_DEFESA } from "@/lib/relatorios/defesa-grupos";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { EscolhaVeiculo, type VeiculoDaLista } from "@/ui/EscolhaVeiculo";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Pacote de defesa · FROTTA" };

export default async function Defesa() {
  await exigirPapel("gestor_geral", "controle_interno");
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase.from("veiculos_situacao").select("id, placa, modelo").order("placa").limit(1000);
  if (error) throw new Error("Não foi possível carregar os veículos.");
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Pacote de defesa de auditoria" texto="Reúne num PDF o que prova que o veículo está certo no período: lançamentos, anexos e a trilha." />
      <Painel aria-label="O que reunir" className="p-5">
        <form action="/relatorios/defesa/pdf" method="post" className="grid gap-4">
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <EscolhaVeiculo veiculos={data as VeiculoDaLista[]} />
            <Campo rotulo="De" name="de" type="date" max={dia} defaultValue={`${dia.slice(0, 4)}-01-01`} required />
            <Campo rotulo="Até" name="ate" type="date" max={dia} defaultValue={dia} required />
          </div>
          <fieldset className="grid gap-2">
            <legend className="font-semibold">Incluir</legend>
            {Object.entries(GRUPOS_DEFESA).map(([k, r]) => (
              <label key={k} className="flex items-center gap-2">
                <input type="checkbox" name="grupo" value={k} defaultChecked />
                <span>{r}</span>
              </label>
            ))}
          </fieldset>
          <div>
            <Botao type="submit" name="formato" value="pdf">Gerar pacote (PDF)</Botao>{" "}
            <Botao type="submit" name="formato" value="xlsx">Excel</Botao>{" "}
            <Botao type="submit" name="formato" value="csv">CSV</Botao>
          </div>
        </form>
      </Painel>
    </>
  );
}
