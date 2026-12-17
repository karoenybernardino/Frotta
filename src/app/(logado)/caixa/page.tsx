import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { PRIORIDADES, SITUACOES, TIPOS } from "@/lib/caixa/caixa";
import { br, um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Caixa de entrada · FROTTA" };

const ABAS = [["recebidos", "Recebidos"], ["enviados", "Enviados"]] as const;

export default async function Caixa({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const pessoa = await exigirSessao();
  const aba = (await searchParams).aba === "enviados" ? "enviados" : "recebidos";
  const supabase = (await clienteSessao())!;
  // Recebidos: o que está comigo (ou com a minha secretaria). Enviados: o que eu abri.
  const consulta = supabase
    .from("pedidos")
    .select("id, ano, numero, tipo, assunto, prioridade, prazo, situacao, atualizado_em, de:usuarios!pedidos_de_id_entidade_id_fkey(nome)")
    .order("atualizado_em", { ascending: false })
    .limit(200);
  const { data, error } = await (aba === "enviados" ? consulta.eq("de_id", pessoa.id) : consulta.neq("situacao", "concluido"));
  if (error) throw new Error("Não foi possível carregar a caixa.");
  const { data: meus } = aba === "recebidos" ? await supabase.rpc("contagem_caixa") : { data: null };

  return (
    <>
      <Cabecalho titulo="Caixa de entrada" texto="Pedidos e documentos que chegaram para você e os que você enviou. Cada um tem protocolo, prazo e o histórico de quem fez o quê.">
        <div className="flex flex-wrap gap-2">
          <Link href="/assinaturas" className={LINK_NORMAL}>
            Assinaturas
          </Link>
          <Link href="/caixa/novo" className={LINK_PRINCIPAL}>
            Novo pedido
          </Link>
        </div>
      </Cabecalho>
      <nav aria-label="Caixa" className="flex gap-2">
        {ABAS.map(([k, r]) => (
          <Link key={k} href={`/caixa?aba=${k}`} aria-current={aba === k ? "page" : undefined} className={`${LINK_NORMAL} ${aba === k ? "bg-surface-2" : ""}`}>
            {r}
            {k === "recebidos" && typeof meus === "number" && meus > 0 ? ` (${meus})` : ""}
          </Link>
        ))}
      </nav>
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          {aba === "recebidos" ? "Em andamento" : "Enviados por você"}
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nada por aqui.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de pedidos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Protocolo</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Assunto</th>
                  <th scope="col">De</th>
                  <th scope="col">Prioridade</th>
                  <th scope="col">Prazo</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Atualizado</th>
                </tr>
              </thead>
              <tbody>
                {data.map((p) => {
                  const [nivel, rotulo] = SITUACOES[p.situacao as keyof typeof SITUACOES];
                  return (
                    <tr key={p.id}>
                      <td className="tabular-nums">
                        <Link href={`/caixa/${p.id}`} className="underline">
                          {String(p.numero).padStart(4, "0")}/{p.ano}
                        </Link>
                      </td>
                      <td>{TIPOS[p.tipo as keyof typeof TIPOS]}</td>
                      <td>{p.assunto}</td>
                      <td>{um(p.de as { nome: string } | { nome: string }[] | null)?.nome}</td>
                      <td>{PRIORIDADES[p.prioridade as keyof typeof PRIORIDADES]}</td>
                      <td className="tabular-nums">{p.prazo ? br(p.prazo) : "-"}</td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                      </td>
                      <td className="tabular-nums">{dataHora(p.atualizado_em)}</td>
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
