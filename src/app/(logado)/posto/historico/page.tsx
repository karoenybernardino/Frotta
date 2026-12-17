import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { COMBUSTIVEIS, SITUACAO_REQUISICAO } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Histórico do posto · FROTTA" };

export default async function HistoricoPosto() {
  await exigirPapel("posto");
  const { data, error } = await (await clienteSessao())!
    .from("requisicoes")
    .select("id, codigo, veiculo_resumo, combustivel, litros_max, litros_confirmados, valor_confirmado, situacao, emitida_em, confirmada_em")
    .order("emitida_em", { ascending: false })
    .limit(200);
  if (error) throw new Error("Não foi possível carregar o histórico.");

  return (
    <>
      <Cabecalho titulo="Histórico do posto" texto="As requisições deste posto e o que foi abastecido em cada uma.">
        <Link href="/posto" className={LINK_NORMAL}>
          Nova confirmação
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Requisições
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma requisição para este posto.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela do histórico">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Combustível</th>
                  <th scope="col">Limite (L)</th>
                  <th scope="col">Abastecido</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {data.map((r) => {
                  const [nivel, rotulo] = SITUACAO_REQUISICAO[r.situacao as keyof typeof SITUACAO_REQUISICAO];
                  return (
                    <tr key={r.id}>
                      <td className="tabular-nums">{r.codigo}</td>
                      <td>{r.veiculo_resumo}</td>
                      <td>{COMBUSTIVEIS[r.combustivel as keyof typeof COMBUSTIVEIS]}</td>
                      <td className="tabular-nums">{r.litros_max}</td>
                      <td className="tabular-nums">{r.confirmada_em ? `${r.litros_confirmados} L, R$ ${r.valor_confirmado} em ${dataHora(r.confirmada_em)}` : "-"}</td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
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
