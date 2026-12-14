import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { situacaoVigencia } from "@/lib/frota/apoio";
import { br } from "@/lib/frota/comum";
import { veiculosDoVinculo } from "@/lib/frota/veiculos-por-vinculo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { SemContrato } from "@/ui/SemContrato";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Cedidos por terceiros · FROTTA" };

type Linha = {
  id: string;
  numero: string;
  quem_cedeu: string;
  nome_cessionario: string;
  inicio: string;
  fim_previsto: string;
  veiculos: { placa: string | null };
};

export default async function Cedidos() {
  const pessoa = await exigirSessao();
  const supabase = (await clienteSessao())!;
  const [termos, veiculos] = await Promise.all([
    supabase.from("cessoes").select("id, numero, quem_cedeu, nome_cessionario, inicio, fim_previsto, veiculos(placa)").order("fim_previsto"),
    veiculosDoVinculo(supabase, "C"),
  ]);
  if (termos.error) throw new Error("Não foi possível carregar os termos.");
  const lista = termos.data as unknown as Linha[];
  const dia = hoje();
  const gestor = pessoa.papeis.includes("gestor_geral");

  return (
    <>
      <Cabecalho titulo="Cedidos por terceiros" texto="Termos de cessão de outro ente ou de particular (SIM 991). Cessão dentro do município não entra aqui.">
        {gestor && (
          <Link href="/cedidos/novo" className={LINK_PRINCIPAL}>
            Novo termo
          </Link>
        )}
      </Cabecalho>
      <SemContrato titulo="Veículo cedido sem termo" rota="/cedidos" pode={gestor} veiculos={veiculos.filter((v) => v.semContrato)} />

      <Painel aria-label="Termos">
        {lista.length === 0 ? (
          <p className="p-5 text-muted">Nenhum termo de cessão.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de termos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Placa</th>
                  <th scope="col">Termo</th>
                  <th scope="col">Quem cedeu</th>
                  <th scope="col">Responsável</th>
                  <th scope="col">Vigência</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((t) => (
                  <tr key={t.id}>
                    <td>{t.veiculos.placa ?? "Sem placa"}</td>
                    <td>
                      <Link href={`/cedidos/${t.id}`} className="font-medium underline underline-offset-4">
                        {t.numero}
                      </Link>
                    </td>
                    <td>{t.quem_cedeu}</td>
                    <td>{t.nome_cessionario}</td>
                    <td>
                      {br(t.inicio)} a {br(t.fim_previsto)}
                    </td>
                    <td>
                      <Situacao {...situacaoVigencia(t.fim_previsto, dia)} />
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
