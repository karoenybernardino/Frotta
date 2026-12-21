import { dadosDoPortal } from "@/lib/portal/dados";
import { tabela, type Veiculo } from "@/lib/portal/regras";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";
import { Abas, Baixar, Numeros, Tabela } from "./pecas";

type Props = { params: Promise<{ cnpj: string }>; searchParams: Promise<Record<string, string | undefined>> };

const sem = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// W01: relação da frota e fornecedores credenciados.
export default async function Frota({ params, searchParams }: Props) {
  const { cnpj } = await params;
  const { lista, q = "", secretaria = "" } = await searchParams;
  const veiculos = await dadosDoPortal(cnpj, "veiculos");
  if (!veiculos) return null;
  const base = `/transparencia/${cnpj}`;
  const deFornecedores = lista === "fornecedores";
  const busca = sem(q);
  const filtrados: Veiculo[] = veiculos.filter((v) => (!secretaria || v.secretaria === secretaria) && sem(`${v.placa ?? ""} ${v.marca} ${v.modelo}`).includes(busca));
  const r = deFornecedores
    ? tabela("fornecedores", ((await dadosDoPortal(cnpj, "fornecedores")) ?? []).filter((f) => sem(f.nome).includes(busca)))
    : tabela("veiculos", filtrados);

  return (
    <>
      <Cabecalho titulo="Veículos da frota" texto="Que veículos o município tem, onde estão lotados e quem são os fornecedores." />
      <Numeros
        itens={[
          ["Veículos", veiculos.length],
          ["Em uso", veiculos.filter((v) => !v.manutencao && v.situacao === "1").length],
          ["Em manutenção", veiculos.filter((v) => v.manutencao).length],
          ["Parados", veiculos.filter((v) => !v.manutencao && (v.situacao === "3" || v.situacao === "4")).length],
        ]}
      />
      <Abas rotulo="Lista" atual={deFornecedores ? "f" : "v"} itens={[["v", "Veículos", base], ["f", "Fornecedores credenciados", `${base}?lista=fornecedores`]]} />
      <Painel aria-label="Lista pública">
        <form className="flex flex-wrap items-end gap-3 p-4 print:hidden" role="search">
          {deFornecedores && <input type="hidden" name="lista" value="fornecedores" />}
          <Campo rotulo={deFornecedores ? "Nome do fornecedor" : "Placa ou modelo"} name="q" type="search" defaultValue={q} maxLength={60} />
          {!deFornecedores && (
            <Escolha rotulo="Secretaria" name="secretaria" defaultValue={secretaria}>
              <option value="">Todas as secretarias</option>
              {[...new Set(veiculos.flatMap((v) => v.secretaria ?? []))].sort().map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Escolha>
          )}
          <Botao type="submit" className="min-h-[42px]">
            Procurar
          </Botao>
        </form>
        <Tabela
          r={r}
          acao={
            deFornecedores
              ? undefined
              : (i) => {
                  const placa = filtrados[i]!.placa;
                  return placa ? (
                    <a href={`${base}/dados/veiculos?formato=pdf&placa=${placa}`} className={LINK_NORMAL} aria-label={`Ficha do veículo ${placa}`}>
                      Ficha
                    </a>
                  ) : null;
                }
          }
        />
      </Painel>
      <Baixar endereco={`${base}/dados/${deFornecedores ? "fornecedores" : "veiculos"}`} />
    </>
  );
}
