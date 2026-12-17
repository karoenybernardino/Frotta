import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { URGENCIAS } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Pedidos de serviço · FROTTA" };

const SITUACOES = { aberta: ["aviso", "Esperando escolha"], escolhida: ["ok", "Oficina escolhida"], cancelada: ["neutro", "Cancelado"] } as const;

export default async function Pedidos() {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "administrador");
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase
    .from("pedidos_servico")
    .select("id, ano, numero, veiculo_resumo, descricao, urgencia, situacao, criado_em")
    .order("criado_em", { ascending: false })
    .limit(200);
  if (error) throw new Error("Não foi possível carregar os pedidos.");
  const pode = pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");

  return (
    <>
      <Cabecalho titulo="Pedidos de serviço e cotação" texto="Peça orçamento a até 5 oficinas, compare lado a lado e registre a escolha. Se não for o menor valor, o motivo é obrigatório.">
        {pode && (
          <Link href="/manutencao/pedidos/novo" className={LINK_PRINCIPAL}>
            Novo pedido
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
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de pedidos de serviço">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Número</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Problema</th>
                  <th scope="col">Urgência</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Criado</th>
                </tr>
              </thead>
              <tbody>
                {data.map((p) => {
                  const [nivel, rotulo] = SITUACOES[p.situacao as keyof typeof SITUACOES];
                  return (
                    <tr key={p.id}>
                      <td className="tabular-nums">
                        <Link href={`/manutencao/pedidos/${p.id}`} className="underline">
                          {String(p.numero).padStart(4, "0")}/{p.ano}
                        </Link>
                      </td>
                      <td>{p.veiculo_resumo}</td>
                      <td>{p.descricao}</td>
                      <td>{URGENCIAS[p.urgencia as keyof typeof URGENCIAS]}</td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                      </td>
                      <td className="tabular-nums">{dataHora(p.criado_em)}</td>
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
