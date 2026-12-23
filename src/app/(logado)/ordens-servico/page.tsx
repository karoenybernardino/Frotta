import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { frotaParaSim } from "@/lib/frota/dados-sim";
import { somarValores } from "@/lib/manutencao/ordem";
import { conferirFrota } from "@/lib/sim/frota";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Ordens de serviço · FROTTA" };

const POR_PAGINA = 50;
const ABAS = [["", "Todas"], ["trava", "Com trava"], ["aberta", "Abertas"]] as const;
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
type Filtros = { mes?: string; busca?: string; aba?: string; pagina?: string };

// Texto decimal ("1234.50") em reais com vírgula, sem passar por número.
const milhar = (v: string) => {
  const [i = "0", f = ""] = v.split(".");
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${f.padEnd(2, "0").slice(0, 2)}`;
};

export default async function Ordens({ searchParams }: { searchParams: Promise<Filtros> }) {
  const pessoa = await exigirSessao();
  const f = await searchParams;
  const pedido = (f.mes ?? "").replace("-", "");
  const mes = /^20\d{2}(0[1-9]|1[0-2])$/.test(pedido) ? pedido : hoje().slice(0, 7).replace("-", "");
  const pagina = Math.max(1, Number(f.pagina) || 1);
  const supabase = (await clienteSessao())!;
  const [frota, entidade] = await Promise.all([frotaParaSim(supabase, mes), supabase.from("entidades").select("tipo").single()]);
  if (!frota || entidade.error) throw new Error("Não foi possível carregar as ordens de serviço.");

  const pacote = conferirFrota(frota, mes, entidade.data.tipo as "P" | "C");
  const placas = new Map(frota.veiculos.map((v) => [v.id, v.placa ?? v.modelo]));
  // Uma linha por ordem: as linhas de veículo (995) ficam juntas.
  const ordens = [...Map.groupBy(frota.ordens, (l) => l.os_id)].map(([id, linhas]) => {
    const primeira = linhas[0]!;
    const erros = linhas.flatMap((l) => pacote.errosPorOrdem.get(l.id) ?? []);
    return {
      id, primeira, erros, placas: linhas.map((l) => placas.get(l.veiculo_id) ?? "Sem placa"), total: somarValores(linhas.map((l) => l.valor_total)),
    };
  });
  const busca = (f.busca ?? "").replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();
  const aba = ABAS.some(([k]) => k === f.aba) ? (f.aba ?? "") : "";
  const filtradas = ordens.filter((o) => {
    if (aba === "trava" && o.erros.length === 0) return false;
    if (aba === "aberta" && o.primeira.situacao !== "aberta") return false;
    return !busca || `${o.primeira.numero} ${o.placas.join(" ")}`.toLowerCase().includes(busca);
  });
  const linhas = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const travas = ordens.filter((o) => o.erros.length > 0).length;
  const endereco = (extra: Record<string, string>) => `/ordens-servico?${new URLSearchParams({ mes, ...(f.busca ? { busca: f.busca } : {}), ...extra })}`;
  const gestor = pessoa.papeis.includes("gestor_geral");

  return (
    <>
      <Cabecalho titulo="Ordens de serviço" texto={`${MESES[Number(mes.slice(4)) - 1]} de ${mes.slice(0, 4)}. Manutenções com nota de empenho. Vão ao SIM no mês da ordem (tabela 995).`}>
        {gestor && (
          <Link href="/ordens-servico/nova" className={LINK_PRINCIPAL}>
            Nova ordem
          </Link>
        )}
      </Cabecalho>

      <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
        {[
          ["Ordens no mês", String(ordens.length), ""],
          ["Abertas", String(ordens.filter((o) => o.primeira.situacao === "aberta").length), "seguram o abastecimento"],
          ["Valor", `R$ ${milhar(somarValores(frota.ordens.map((l) => l.valor_total)))}`, ""],
          ["Travas para corrigir", String(travas), travas ? "impedem o envio" : "nenhuma"],
        ].map(([rotulo, numero, nota]) => (
          <Painel key={rotulo} className="grid gap-1 p-4">
            <p className="text-xs font-semibold text-muted">{rotulo}</p>
            <p className="text-2xl font-semibold tabular-nums">{numero}</p>
            {nota && <p className="text-xs text-muted">{nota}</p>}
          </Painel>
        ))}
      </div>

      <Painel aria-label="Filtros" className="flex flex-wrap items-end justify-between gap-3 p-3">
        <form className="flex flex-wrap items-end gap-3" role="search">
          <Campo rotulo="Mês" type="month" name="mes" defaultValue={`${mes.slice(0, 4)}-${mes.slice(4)}`} />
          <Campo rotulo="Número ou placa" name="busca" defaultValue={f.busca ?? ""} />
          <input type="hidden" name="aba" value={aba} />
          <Botao type="submit" variante="normal" className="min-h-[42px]">
            Filtrar
          </Botao>
        </form>
        <div className="flex flex-wrap rounded-[10px] bg-surface-2 p-1" role="group" aria-label="Situação da ordem">
          {ABAS.map(([k, nome]) => (
            <Link key={k} href={endereco(k ? { aba: k } : {})} aria-current={aba === k ? "true" : undefined} className="inline-flex min-h-9 items-center rounded-lg px-3 text-[13px] font-medium text-muted aria-[current=true]:bg-surface aria-[current=true]:text-text aria-[current=true]:shadow-sm">
              {nome}
            </Link>
          ))}
        </div>
      </Painel>

      <Painel aria-label="Ordens de serviço do mês">
        {linhas.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma ordem com esse filtro.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de ordens de serviço">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Ordem</th>
                  <th scope="col">Data</th>
                  <th scope="col">Placa</th>
                  <th scope="col">Serviço</th>
                  <th scope="col">Oficina</th>
                  <th scope="col">Valor (R$)</th>
                  <th scope="col">Empenho</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Conferência</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/ordens-servico/${o.id}`} className="underline" aria-label={`Abrir a ordem ${o.primeira.numero}`}>
                        {o.primeira.numero}
                      </Link>
                    </td>
                    <td>{br(o.primeira.data_os)}</td>
                    <td>{o.placas.join(", ")}</td>
                    <td className="max-w-[260px] truncate" title={o.primeira.descricao}>{o.primeira.descricao}</td>
                    <td>{o.primeira.nome_prestador || "—"}</td>
                    <td className="tabular-nums">{milhar(o.total)}</td>
                    <td className="tabular-nums">{o.primeira.numero_empenho}</td>
                    <td>{o.primeira.situacao === "concluida" ? "Concluída" : "Aberta"}</td>
                    <td>
                      {o.erros.length ? (
                        <Situacao nivel="erro" texto={o.erros[0]!.mensagem.replace(/^Tabela \d+, linha \d+: /, "")} />
                      ) : (
                        <Situacao nivel="ok" texto="Conferida" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-border p-3 text-xs text-muted" aria-live="polite">
          Mostrando {linhas.length} de {filtradas.length} ordens
          {paginas > 1 && (
            <>
              {" · "}
              {pagina > 1 && <Link href={endereco({ aba, pagina: String(pagina - 1) })}>Anterior</Link>}
              {pagina > 1 && pagina < paginas && " · "}
              {pagina < paginas && <Link href={endereco({ aba, pagina: String(pagina + 1) })}>Próxima</Link>}
            </>
          )}
        </p>
      </Painel>
    </>
  );
}
