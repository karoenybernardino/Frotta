import { hoje } from "@/lib/entidade/regras";
import { dadosDoPortal } from "@/lib/portal/dados";
import { AGRUPAR, ehAgrupar, mesDoPortal, nomeDoMes, reais, somarGastos, tabela, tabelaGastos } from "@/lib/portal/regras";
import type { Relatorio } from "@/lib/relatorios/dados";
import { Botao } from "@/ui/Botao";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Painel } from "@/ui/Painel";
import { Abas, Baixar, Numeros, Tabela } from "../pecas";
import { Complementar } from "../Complementar";

type Props = { params: Promise<{ cnpj: string }>; searchParams: Promise<Record<string, string | undefined>> };

const REGISTROS = { abastecimentos: "Abastecimentos", manutencoes: "Manutenções", locacoes: "Locações" } as const;

// W02: gastos por mês, ano, secretaria e veículo, e os registros um por um. Sem nome de motorista.
export default async function Gastos({ params, searchParams }: Props) {
  const { cnpj } = await params;
  const p = await searchParams;
  const gastos = await dadosDoPortal(cnpj, "gastos");
  if (!gastos) return null;
  const mes = mesDoPortal(p.mes, hoje());
  const registro = p.ver && Object.hasOwn(REGISTROS, p.ver) ? (p.ver as keyof typeof REGISTROS) : null;
  const por = ehAgrupar(p.ver) ? p.ver : "mes";
  const atual = registro ?? por;
  const placa = (p.placa ?? "").toUpperCase().trim();

  let r: Relatorio;
  if (registro) {
    const linhas = (await dadosDoPortal(cnpj, registro, mes)) ?? [];
    const filtradas = linhas.filter((l) => (l.placa ?? "").includes(placa));
    r = tabela(registro, filtradas as never);
  } else {
    r = tabelaGastos(gastos, por, mes);
  }
  const total = somarGastos(gastos.filter((g) => g.mes === mes));
  const base = `/transparencia/${cnpj}`;
  const link = (ver: string) => `${base}/gastos?ver=${ver}&mes=${mes}`;

  return (
    <>
      <Cabecalho titulo="Gastos da frota" texto="Quanto o município gastou com combustível, manutenção e locação." />
      <Complementar cnpj={cnpj} />
      <Numeros
        itens={[
          [`Total em ${nomeDoMes(mes)}`, reais(total.total)],
          ["Combustível", reais(total.combustivel)],
          ["Manutenção", reais(total.manutencao)],
          ["Locação", reais(total.locacao)],
        ]}
      />
      <Abas rotulo="Agrupar" atual={atual} itens={Object.entries({ ...AGRUPAR, ...REGISTROS }).map(([k, nome]) => [k, nome, link(k)])} />
      <Painel aria-label={r.titulo}>
        <form className="flex flex-wrap items-end gap-3 p-4 print:hidden" role="search">
          <input type="hidden" name="ver" value={atual} />
          <Campo rotulo="Mês" name="mes" type="month" defaultValue={mes} max={hoje().slice(0, 7)} />
          {registro && <Campo rotulo="Placa" name="placa" type="search" defaultValue={placa} maxLength={7} />}
          <Botao type="submit" className="min-h-[42px]">
            Ver
          </Botao>
        </form>
        <h2 className="px-4 pb-2 text-lg">{registro ? `${r.titulo}, ${nomeDoMes(mes)}` : `${r.titulo}: ${r.texto}`}</h2>
        <Tabela r={r} />
        <p className="border-t border-border p-3 text-xs text-muted">{r.nota}</p>
      </Painel>
      <Baixar endereco={registro ? `${base}/dados/${registro}?mes=${mes}` : `${base}/dados/gastos?ver=${por}&mes=${mes}`} />
    </>
  );
}
