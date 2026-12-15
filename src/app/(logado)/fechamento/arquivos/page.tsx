import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Arquivos gerados · FROTTA" };

const SITUACOES = { fechado: ["aviso", "Fechado"], entregue: ["ok", "Entregue"], reaberto: ["neutro", "Reaberto"] } as const;

export default async function Arquivos() {
  await exigirPapel("gestor_geral", "controle_interno");
  const supabase = (await clienteSessao())!;
  // shortcut: últimos 36 meses; mais que isso, com a tela de busca.
  const [fechamentos, pacotes] = await Promise.all([
    supabase
      .from("fechamentos")
      .select("id, referencia, situacao, fechado_em, recebedor_nome, entrega_data, motivo_reabertura")
      .order("referencia", { ascending: false })
      .order("fechado_em", { ascending: false })
      .limit(36),
    supabase.from("pacotes_sim").select("fechamento_id, nome, sha256, gerado_em").order("gerado_em", { ascending: false }).limit(500),
  ]);
  if (fechamentos.error || pacotes.error) throw new Error("Não foi possível carregar os arquivos gerados.");
  const doMes = Map.groupBy(pacotes.data, (p) => p.fechamento_id);

  return (
    <>
      <Cabecalho titulo="Arquivos gerados" texto="O FROTTA entrega os arquivos da frota. A contabilidade junta à remessa do mês e envia pelo SIMWEB.">
        <Link href="/fechamento" className={LINK_NORMAL}>
          Fechamento do mês
        </Link>
      </Cabecalho>
      <Painel aria-label="Meses fechados">
        {fechamentos.data.length === 0 ? (
          <p className="p-5 text-muted">Nenhum mês fechado ainda. Feche o primeiro em Fechamento do mês.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de meses fechados">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Mês</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Fechado em</th>
                  <th scope="col">Entrega</th>
                  <th scope="col">Arquivos gerados</th>
                </tr>
              </thead>
              <tbody>
                {fechamentos.data.map((f) => {
                  const [nivel, rotulo] = SITUACOES[f.situacao as keyof typeof SITUACOES];
                  const lista = doMes.get(f.id) ?? [];
                  return (
                    <tr key={f.id}>
                      <td>
                        <Link href={`/fechamento?mes=${f.referencia}`} className="underline">
                          {nomeMes(String(f.referencia))}
                        </Link>
                      </td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                        {f.motivo_reabertura && <p className="max-w-[260px] text-xs text-muted">{f.motivo_reabertura}</p>}
                      </td>
                      <td className="tabular-nums">{dataHora(f.fechado_em)}</td>
                      <td>{f.entrega_data ? `${br(f.entrega_data)}, ${f.recebedor_nome}` : "—"}</td>
                      <td>
                        {lista.length === 0 ? (
                          "—"
                        ) : (
                          <ul className="grid gap-1 text-xs">
                            {lista.slice(0, 3).map((p) => (
                              <li key={`${p.nome}-${p.gerado_em}`}>
                                {p.nome} · {dataHora(p.gerado_em)} · SHA-256 {p.sha256.slice(0, 12)}…
                              </li>
                            ))}
                            {lista.length > 3 && <li className="text-muted">e mais {lista.length - 3}</li>}
                          </ul>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </>
  );
}
