import type { Metadata } from "next";
import Link from "next/link";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { diasParaPrazo, mesPedido, nomeMes } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { prazoDeEnvio } from "@/lib/sim/prazo";
import { situacaoEnvio } from "@/lib/suporte/suporte";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Envios ao SIM · FROTTA" };

const ROTULOS = { entregue: ["ok", "Entregue ao TCE"], fechado: ["aviso", "Fechado, falta entregar"], atrasado: ["erro", "Atrasado"], em_dia: ["neutro", "Em dia, ainda aberto"] } as const;

export default async function Envios({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await exigirEquipe();
  const dia = hoje();
  const mes = mesPedido((await searchParams).mes, dia);
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase.rpc("envios_por_cliente", { p_referencia: Number(mes) });
  if (error) throw new Error("Não foi possível carregar os envios.");
  const linhas = data as { entidade_id: string; nome: string; situacao: string | null; entregue_em: string | null }[];
  const prazo = prazoDeEnvio(mes);

  return (
    <>
      <Cabecalho titulo="Envios ao SIM" texto="Quem já fechou o mês e quem precisa de ajuda antes do prazo. Só a situação aparece, não o conteúdo dos arquivos." />
      <form className="flex flex-wrap items-end gap-3" role="search">
        <Campo rotulo="Mês" name="mes" type="month" defaultValue={`${mes.slice(0, 4)}-${mes.slice(4)}`} required />
        <Botao type="submit" variante="normal">
          Ver
        </Botao>
      </form>
      <Painel aria-labelledby="t-envios">
        <h2 id="t-envios" className="border-b border-border p-4 text-lg">
          {nomeMes(mes)}: prazo em {br(prazo)} ({diasParaPrazo(mes, dia) >= 0 ? `${diasParaPrazo(mes, dia)} dias` : "passou"})
        </h2>
        {linhas.length === 0 ? (
          <p className="p-5 text-muted">Nada por aqui.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de envios">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Cliente</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Entregue em</th>
                  <th scope="col">Ação</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => {
                  const s = situacaoEnvio(l.situacao, mes, dia);
                  const [nivel, rotulo] = ROTULOS[s];
                  return (
                    <tr key={l.entidade_id}>
                      <td>{l.nome}</td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                      </td>
                      <td className="tabular-nums">{l.entregue_em ? dataHora(l.entregue_em) : "-"}</td>
                      <td>
                        {s === "atrasado" || s === "em_dia" ? (
                          <Link href={`/equipe/comunicados?cliente=${l.entidade_id}`} className="underline">
                            Avisar
                          </Link>
                        ) : (
                          "-"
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
