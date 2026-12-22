import { dadosDoPortal } from "@/lib/portal/dados";
import { tabela, TIPOS_PORTAL } from "@/lib/portal/regras";
import { Botao } from "@/ui/Botao";
import { Cabecalho } from "@/ui/Cabecalho";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";
import { Baixar, Tabela } from "../pecas";
import { Complementar } from "../Complementar";

type Props = { params: Promise<{ cnpj: string }>; searchParams: Promise<Record<string, string | undefined>> };

// W05: contratos de combustível, manutenção e locação, com o executado.
export default async function Contratos({ params, searchParams }: Props) {
  const { cnpj } = await params;
  const { tipo = "" } = await searchParams;
  const contratos = await dadosDoPortal(cnpj, "contratos");
  if (!contratos) return null;
  const r = tabela("contratos", contratos.filter((c) => !tipo || c.tipo === tipo));

  return (
    <>
      <Cabecalho titulo="Contratos da frota" texto="Contratos de combustível, manutenção e locação, com o que já foi executado." />
      <Complementar cnpj={cnpj} />
      <Painel aria-label="Contratos">
        <form className="flex flex-wrap items-end gap-3 p-4 print:hidden" role="search">
          <Escolha rotulo="Tipo" name="tipo" defaultValue={tipo}>
            <option value="">Todos os tipos</option>
            {Object.entries(TIPOS_PORTAL).map(([k, nome]) => (
              <option key={k} value={k}>
                {nome}
              </option>
            ))}
          </Escolha>
          <Botao type="submit" className="min-h-[42px]">
            Filtrar
          </Botao>
        </form>
        <Tabela r={r} />
        <p className="border-t border-border p-3 text-xs text-muted">
          Executado é a soma dos serviços lançados no controle da frota dentro da vigência. Valor contratado, empenho e pagamento estão no portal da contabilidade do município.
        </p>
      </Painel>
      <Baixar endereco={`/transparencia/${cnpj}/dados/contratos`} />
    </>
  );
}
