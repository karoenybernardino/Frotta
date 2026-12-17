import type { Metadata } from "next";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { darVisto } from "@/lib/uso/acoes";
import { opcoes } from "@/lib/uso/dados";
import { diaValido, limitesDoDia } from "@/lib/uso/dia";
import { horaLocal } from "@/lib/uso/uso";
import { Botao } from "@/ui/Botao";
import { Cabecalho } from "@/ui/Cabecalho";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Mapa diário · FROTTA" };

export default async function Mapa({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  await exigirSessao();
  const dia = diaValido((await searchParams).dia, hoje());
  const { de, ate } = limitesDoDia(dia);
  const [{ data, error }, { condutores }] = await Promise.all([
    (await clienteSessao())!
      .from("viagens")
      .select("id, condutor_id, saida_em, retorno_em, odometro_saida, odometro_retorno, pernoite, visto_em, veiculos(placa, modelo)")
      .gte("saida_em", de)
      .lt("saida_em", ate)
      .order("saida_em"),
    opcoes(),
  ]);
  if (error) throw new Error("Não foi possível carregar o mapa do dia.");
  const nomes = new Map(condutores.map((c) => [c.id, c.nome]));
  const semVisto = data.filter((v) => v.retorno_em && !v.visto_em).length;

  return (
    <>
      <Cabecalho titulo="Mapa diário" texto={semVisto ? `${semVisto} viagem${semVisto === 1 ? "" : "ns"} voltou e espera o visto.` : "Saídas, entradas e hodômetro de cada veículo no dia."} />
      <Painel className="p-4">
        <form className="flex flex-wrap items-end gap-3" role="search">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="dia" className="text-xs font-semibold">
              Dia
            </label>
            <input id="dia" name="dia" type="date" defaultValue={dia} className="min-h-[42px] rounded-[10px] border border-border-forte bg-surface px-3" />
          </div>
          <Botao type="submit" className="min-h-[42px]">
            Ver o dia
          </Botao>
        </form>
      </Painel>
      <Painel aria-labelledby="t-mapa">
        <h2 id="t-mapa" className="border-b border-border p-4 text-lg">
          Viagens do dia
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma saída registrada neste dia.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela do mapa diário">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Veículo</th>
                  <th scope="col">Motorista</th>
                  <th scope="col">Saída</th>
                  <th scope="col">Entrada</th>
                  <th scope="col">Rodou</th>
                  <th scope="col">Visto</th>
                </tr>
              </thead>
              <tbody>
                {data.map((v) => {
                  const ve = um(v.veiculos as { placa: string | null; modelo: string } | { placa: string | null; modelo: string }[] | null);
                  return (
                    <tr key={v.id}>
                      <td>{ve?.placa ?? ve?.modelo}</td>
                      <td>{nomes.get(v.condutor_id) ?? "Motorista"}</td>
                      <td className="tabular-nums">
                        {horaLocal(v.saida_em)}, {v.odometro_saida.toLocaleString("pt-BR")} km
                      </td>
                      <td className="tabular-nums">
                        {v.retorno_em ? `${horaLocal(v.retorno_em)}, ${v.odometro_retorno!.toLocaleString("pt-BR")} km${v.pernoite ? ", pernoite" : ""}` : <Situacao nivel="aviso" texto="Fora" />}
                      </td>
                      <td className="tabular-nums">{v.odometro_retorno !== null ? `${(v.odometro_retorno - v.odometro_saida).toLocaleString("pt-BR")} km` : "-"}</td>
                      <td>
                        {v.visto_em ? (
                          <Situacao nivel="ok" texto={`Visto em ${dataHora(v.visto_em)}`} />
                        ) : v.retorno_em ? (
                          <Formulario acao={darVisto} botao="Dar visto" variante="normal">
                            <input type="hidden" name="id" value={v.id} />
                          </Formulario>
                        ) : (
                          <span className="text-muted">Depois da volta</span>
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
