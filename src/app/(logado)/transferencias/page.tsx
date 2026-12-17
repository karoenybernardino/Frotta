import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { SITUACOES_TRANSFERENCIA, TIPOS_TRANSFERENCIA } from "@/lib/condutores/condutores";
import { br, um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { nomeVeiculo } from "@/lib/uso/dados";
import { Cabecalho, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Transferências · FROTTA" };

export default async function Transferencias() {
  const pessoa = await exigirSessao();
  const gestor = pessoa.papeis.includes("gestor_geral");
  const { data, error } = await (await clienteSessao())!
    .from("transferencias")
    .select("id, ano, numero, data, tipo, situacao, veiculos(placa, modelo), de:unidades!transferencias_de_unidade_id_entidade_id_fkey(nome), para:unidades!transferencias_para_unidade_id_entidade_id_fkey(nome)")
    .order("data", { ascending: false })
    .order("numero", { ascending: false })
    .limit(200);
  if (error) throw new Error("Não foi possível carregar as transferências.");
  const nome = (x: unknown) => um(x as { nome: string } | { nome: string }[] | null)?.nome ?? "";

  return (
    <>
      <Cabecalho titulo="Transferências entre secretarias" texto="O termo tem dois lados: quem entrega registra, quem recebe confirma no sistema.">
        {gestor && (
          <Link href="/transferencias/nova" className={LINK_PRINCIPAL}>
            Novo termo
          </Link>
        )}
      </Cabecalho>
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Termos
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nenhum termo ainda.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de termos de transferência">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Termo</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">De</th>
                  <th scope="col">Para</th>
                  <th scope="col">Data</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {data.map((t) => {
                  const [nivel, rotulo] = SITUACOES_TRANSFERENCIA[t.situacao as keyof typeof SITUACOES_TRANSFERENCIA];
                  return (
                    <tr key={t.id}>
                      <td className="tabular-nums">
                        <Link href={`/transferencias/${t.id}`} className="underline">
                          {String(t.numero).padStart(4, "0")}/{t.ano}
                        </Link>
                      </td>
                      <td>{nomeVeiculo(um(t.veiculos as never))}</td>
                      <td>{nome(t.de)}</td>
                      <td>{nome(t.para)}</td>
                      <td className="tabular-nums">{br(t.data)}</td>
                      <td>{TIPOS_TRANSFERENCIA[t.tipo as keyof typeof TIPOS_TRANSFERENCIA]}</td>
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
