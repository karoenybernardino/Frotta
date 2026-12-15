import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { ALERTAS, type AlertaCodigo } from "@/lib/abastecimento/alertas";
import { provasDoMes } from "@/lib/abastecimento/dados";
import { hoje } from "@/lib/entidade/regras";
import { frotaParaSim } from "@/lib/frota/dados-sim";
import { br } from "@/lib/frota/comum";
import { PAGAMENTOS } from "@/lib/sim/dominios";
import { conferirFrota } from "@/lib/sim/frota";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Painel } from "@/ui/Painel";
import { SeloEvidencia } from "@/ui/SeloEvidencia";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Abastecimentos · FROTTA" };

const POR_PAGINA = 50;
const ABAS = [["", "Todos"], ["trava", "Com trava"], ["alerta", "Com alerta"], ["ok", "Conferidos"]] as const;
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
type Filtros = { mes?: string; busca?: string; aba?: string; pagina?: string };

// Texto decimal ("1234.50") em reais ou litros com vírgula, sem passar por número.
const milhar = (v: string, casas: number) => {
  const [i = "0", f = ""] = v.split(".");
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${f.padEnd(casas, "0").slice(0, casas)}`;
};
const somar = (valores: string[], casas: number) => {
  const total = valores.reduce((s, v) => s + BigInt(v.replace(".", "")), 0n).toString().padStart(casas + 1, "0");
  return `${total.slice(0, -casas)}.${total.slice(-casas)}`;
};

export default async function Abastecimentos({ searchParams }: { searchParams: Promise<Filtros> }) {
  const pessoa = await exigirSessao();
  const f = await searchParams;
  const pedido = (f.mes ?? "").replace("-", "");
  const mes = /^20\d{2}(0[1-9]|1[0-2])$/.test(pedido) ? pedido : hoje().slice(0, 7).replace("-", "");
  const pagina = Math.max(1, Number(f.pagina) || 1);
  const supabase = (await clienteSessao())!;
  const [frota, entidade, provas] = await Promise.all([
    frotaParaSim(supabase, mes),
    supabase.from("entidades").select("tipo").single(),
    provasDoMes(supabase, mes),
  ]);
  if (!frota || entidade.error) throw new Error("Não foi possível carregar os abastecimentos.");

  const pacote = conferirFrota(frota, mes, entidade.data.tipo as "P" | "C");
  const placas = new Map(frota.veiculos.map((v) => [v.id, v.placa ?? v.modelo]));
  const busca = (f.busca ?? "").replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();
  const todos = frota.abastecimentos;
  const comTrava = (id: string) => (pacote.errosPorAbastecimento.get(id)?.length ?? 0) > 0;
  const aba = ABAS.some(([k]) => k === f.aba) ? (f.aba ?? "") : "";
  const filtrados = todos.filter((a) => {
    const ok = !comTrava(a.id) && a.alertas.length === 0;
    if (aba === "trava" && !comTrava(a.id)) return false;
    if (aba === "alerta" && (comTrava(a.id) || a.alertas.length === 0)) return false;
    if (aba === "ok" && !ok) return false;
    return !busca || `${placas.get(a.veiculo_id) ?? ""} ${a.nome_responsavel}`.toLowerCase().includes(busca);
  });
  const linhas = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const litros = somar(todos.filter((a) => a.unidade_medida === "1").map((a) => a.quantidade), 3);
  const valor = somar(todos.map((a) => a.valor_total), 2);
  const travas = todos.filter((a) => comTrava(a.id)).length;
  const endereco = (extra: Record<string, string>) => `/abastecimentos?${new URLSearchParams({ mes, ...(f.busca ? { busca: f.busca } : {}), ...extra })}`;
  const gestor = pessoa.papeis.includes("gestor_geral");

  return (
    <>
      <Cabecalho titulo="Abastecimentos" texto={`${MESES[Number(mes.slice(4)) - 1]} de ${mes.slice(0, 4)}. Cada lançamento passa pelas travas antes de ir ao SIM (tabela 994).`}>
        {gestor && (
          <>
          <Link href="/abastecimentos/importar" className={LINK_NORMAL}>
            Importar do cartão
          </Link>
          <Link href="/abastecimentos/novo" className={LINK_PRINCIPAL}>
            Lançar abastecimento
          </Link>
          </>
        )}
      </Cabecalho>

      <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
        {[
          ["Lançamentos no mês", String(todos.length), ""],
          ["Litros", milhar(litros, 0), ""],
          ["Valor", `R$ ${milhar(valor, 2)}`, ""],
          ["Travas para corrigir", String(travas), travas ? "impedem o envio" : "nenhuma"],
        ].map(([rotulo, numero, nota]) => (
          <Painel key={rotulo} className="grid gap-1 p-4">
            <p className="text-xs font-semibold text-muted">{rotulo}</p>
            <p className="text-2xl font-semibold tabular-nums">{numero}</p>
            {nota && <p className="text-xs text-muted">{nota}</p>}
          </Painel>
        ))}
      </div>

      <Painel aria-label="Filtros" className="p-4">
        <form className="flex flex-wrap items-end gap-3" role="search">
          <Campo rotulo="Mês" type="month" name="mes" defaultValue={`${mes.slice(0, 4)}-${mes.slice(4)}`} />
          <Campo rotulo="Placa ou servidor" name="busca" defaultValue={f.busca ?? ""} />
          <input type="hidden" name="aba" value={aba} />
          <Botao type="submit" variante="normal" className="min-h-[42px]">
            Filtrar
          </Botao>
        </form>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Situação do lançamento">
          {ABAS.map(([k, nome]) => (
            <Link key={k} href={endereco(k ? { aba: k } : {})} aria-current={aba === k ? "true" : undefined} className={`${LINK_NORMAL} aria-[current=true]:bg-surface-2`}>
              {nome}
            </Link>
          ))}
        </div>
      </Painel>

      <Painel aria-label="Abastecimentos do mês">
        {linhas.length === 0 ? (
          <p className="p-5 text-muted">Nenhum abastecimento com esse filtro.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de abastecimentos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Placa</th>
                  <th scope="col">Hodômetro</th>
                  <th scope="col">Litros</th>
                  <th scope="col">Valor (R$)</th>
                  <th scope="col">Pagamento</th>
                  <th scope="col">Servidor</th>
                  <th scope="col">Provas</th>
                  <th scope="col">Conferência</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((a) => {
                  const erros = pacote.errosPorAbastecimento.get(a.id);
                  const alerta = a.alertas[0] as AlertaCodigo | undefined;
                  return (
                    <tr key={a.id}>
                      <td>
                        <Link href={`/abastecimentos/${a.id}`} className="underline" aria-label={`Abrir o abastecimento de ${placas.get(a.veiculo_id) ?? "veículo sem placa"} em ${br(a.data)}`}>
                          {br(a.data).slice(0, 5)}
                        </Link>
                      </td>
                      <td>{placas.get(a.veiculo_id) ?? "Sem placa"}</td>
                      <td className="tabular-nums">{milhar(String(a.odometro), 0)}</td>
                      <td className="tabular-nums">{milhar(a.quantidade, 3)}</td>
                      <td className="tabular-nums">{milhar(a.valor_total, 2)}</td>
                      <td>{PAGAMENTOS[a.tipo_pagamento as keyof typeof PAGAMENTOS]}</td>
                      <td>{a.nome_responsavel}</td>
                      <td>
                        <SeloEvidencia categorias={provas.get(a.id) ?? []} />
                      </td>
                      <td>
                        {erros?.length ? (
                          <Situacao nivel="erro" texto={erros[0]!.mensagem.replace(/^Tabela \d+, linha \d+: /, "")} />
                        ) : alerta ? (
                          <Situacao nivel="aviso" texto={ALERTAS[alerta] ?? alerta} />
                        ) : (
                          <Situacao nivel="ok" texto="Conferido" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-border p-3 text-xs text-muted" aria-live="polite">
          Mostrando {linhas.length} de {filtrados.length} lançamentos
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
