import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { conferirMes } from "@/lib/fechamento/dados";
import { mesPedido, nomeMes } from "@/lib/fechamento/fechamento";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Erros de validação · FROTTA" };

export default async function Erros({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await exigirPapel("gestor_geral", "controle_interno");
  const mes = mesPedido((await searchParams).mes, hoje());
  const conferido = await conferirMes((await clienteSessao())!, mes);
  if (!conferido) throw new Error("Não foi possível carregar os erros.");
  const { erros } = conferido;

  return (
    <>
      <Cabecalho titulo={`Erros de ${nomeMes(mes)}`} texto="O que o SIM recusaria hoje. Cada erro diz o que está errado e como corrigir.">
        <Link href={`/fechamento?mes=${mes}`} className={LINK_NORMAL}>
          Voltar ao fechamento
        </Link>
      </Cabecalho>
      <Painel aria-label="Erros do mês">
        {erros.length === 0 ? (
          <p className="p-5 text-muted">Nenhum erro neste mês.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de erros">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Tabela</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">O que está errado</th>
                  <th scope="col">Como corrigir</th>
                  <th scope="col">Ação</th>
                </tr>
              </thead>
              <tbody>
                {erros.map((e, i) => (
                  <tr key={i}>
                    <td className="tabular-nums">{e.tabela ?? "—"}</td>
                    <td>{e.placa}</td>
                    <td>{e.mensagem}</td>
                    <td>{e.dica}</td>
                    <td>
                      {e.href ? (
                        <Link href={e.href} className="underline" aria-label={`Corrigir ${e.placa}`}>
                          Corrigir
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </>
  );
}
