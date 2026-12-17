import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { diaHoraLocal, SITUACOES_PEDIDO, TIPOS_PEDIDO } from "@/lib/uso/uso";
import { Cabecalho, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Solicitações de veículo · FROTTA" };

export default async function Solicitacoes() {
  const pessoa = await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral", "controle_interno");
  const podePedir = pessoa.papeis.some((p) => ["solicitante", "responsavel_transporte", "gestor_geral"].includes(p));
  const { data, error } = await (await clienteSessao())!
    .from("solicitacoes")
    .select("id, numero, finalidade, saida_em, tipo_veiculo, situacao, especial, unidades(nome)")
    .order("saida_em", { ascending: false })
    .limit(200);
  if (error) throw new Error("Não foi possível carregar os pedidos.");
  const esperando = data.filter((s) => s.situacao === "aguardando" || s.situacao === "em_autorizacao").length;

  return (
    <>
      <Cabecalho titulo="Solicitações de veículo" texto={esperando ? `${esperando} esperando decisão.` : "Nenhum pedido esperando decisão."}>
        {podePedir && (
          <Link href="/uso/solicitar" className={LINK_PRINCIPAL}>
            Pedir veículo
          </Link>
        )}
      </Cabecalho>
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Pedidos
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nenhum pedido ainda.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de pedidos de veículo">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Pedido</th>
                  <th scope="col">Secretaria</th>
                  <th scope="col">Finalidade</th>
                  <th scope="col">Saída</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {data.map((s) => {
                  const [nivel, rotulo] = SITUACOES_PEDIDO[s.situacao as keyof typeof SITUACOES_PEDIDO];
                  return (
                    <tr key={s.id}>
                      <td className="tabular-nums">
                        <Link href={`/uso/solicitacoes/${s.id}`} className="underline">
                          {String(s.numero).padStart(4, "0")}
                        </Link>
                      </td>
                      <td>{um(s.unidades as { nome: string } | { nome: string }[] | null)?.nome}</td>
                      <td>{s.finalidade}</td>
                      <td className="tabular-nums">{diaHoraLocal(s.saida_em)}</td>
                      <td>{TIPOS_PEDIDO[s.tipo_veiculo as keyof typeof TIPOS_PEDIDO]}</td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                        {s.especial.length > 0 && <span className="sr-only"> (autorização especial)</span>}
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
