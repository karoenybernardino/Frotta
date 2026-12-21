import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { registrarDestino } from "@/lib/gestao/acoes";
import { custosVeiculos } from "@/lib/gestao/dados";
import { antieconomico, custoPorKm, DESTINOS, diasParado, ocioso } from "@/lib/gestao/gestao";
import { decimal2 } from "@/lib/painel/painel";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Exportar } from "@/ui/Exportar";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Ociosos e antieconômicos · FROTTA" };

const ABAS = [["", "Todos"], ["o", "Ociosos"], ["a", "Antieconômicos"]] as const;

export default async function Ociosos({ searchParams }: { searchParams: Promise<{ motivo?: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "prefeito");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const { motivo = "" } = await searchParams;
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const [custos, decisoes, mes] = await Promise.all([
    custosVeiculos(supabase, `${dia.slice(0, 4)}-01-01`, dia),
    supabase.from("decisoes_destino").select("veiculo_id, destino, justificativa").order("decidido_em").limit(1000),
    custosVeiculos(supabase, `${dia.slice(0, 7)}-01`, dia),
  ]);
  if (!custos || !mes || decisoes.error) throw new Error("Não foi possível carregar os veículos.");
  const kmNoMes = new Map(mes.map((l) => [l.veiculo_id, l.km]));
  const decidido = new Map(decisoes.data.map((d) => [d.veiculo_id, d]));
  const lista = custos
    .map((l) => ({ l, o: ocioso(l, dia), a: antieconomico(l) }))
    .filter(({ o, a }) => (motivo === "o" ? o : motivo === "a" ? a : o || a))
    .sort((x, y) => diasParado(y.l, dia) - diasParado(x.l, dia));

  return (
    <>
      <Cabecalho titulo="Ociosos e antieconômicos" texto="Veículos parados há mais de 30 dias ou com manutenção no ano acima de 30% do valor de mercado. O gestor decide o destino.">
        <Exportar consulta="rel=ociosos" />
      </Cabecalho>
      <Painel aria-labelledby="t-candidatos">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <h2 id="t-candidatos" className="text-lg">
            Candidatos
          </h2>
          <div className="flex flex-wrap gap-2 print:hidden" role="group" aria-label="Motivo">
            {ABAS.map(([k, nome]) => (
              <Link key={k} href={k ? `/ociosos?motivo=${k}` : "/ociosos"} aria-current={motivo === k ? "true" : undefined} className={`${LINK_NORMAL} aria-[current=true]:bg-surface-2`}>
                {nome}
              </Link>
            ))}
          </div>
        </header>
        {lista.length === 0 ? (
          <p className="p-5 text-muted">Nenhum veículo aqui.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de candidatos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Veículo</th>
                  <th scope="col">Secretaria</th>
                  <th scope="col" className="text-right">Dias parado</th>
                  <th scope="col" className="text-right">Km no mês</th>
                  <th scope="col" className="text-right">Custo por km no ano</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Destino</th>
                </tr>
              </thead>
              <tbody>
                {lista.map(({ l, o, a }) => {
                  const porKm = custoPorKm(l);
                  const d = decidido.get(l.veiculo_id);
                  return (
                    <tr key={l.veiculo_id}>
                      <td>
                        <b>{l.placa ?? "Sem placa"}</b> {l.marca} {l.modelo}
                      </td>
                      <td>{l.secretaria ?? "—"}</td>
                      <td className="text-right tabular-nums">{diasParado(l, dia)}</td>
                      <td className="text-right tabular-nums">{(kmNoMes.get(l.veiculo_id) ?? 0).toLocaleString("pt-BR")}</td>
                      <td className="text-right tabular-nums">{porKm === null ? "—" : `R$ ${decimal2(porKm)}`}</td>
                      <td>
                        <div className="grid gap-1">
                          {o && <Situacao nivel="aviso" texto="Ocioso" />}
                          {a && <Situacao nivel="erro" texto="Antieconômico" />}
                        </div>
                      </td>
                      <td className="min-w-[240px]">
                        {d && (
                          <p className="text-[13px]">
                            <b>{DESTINOS[d.destino as keyof typeof DESTINOS]}</b>
                            <span className="block text-xs text-muted">{d.justificativa}</span>
                          </p>
                        )}
                        {gestor ? (
                          <details className="print:hidden">
                            <summary className="cursor-pointer text-[13px] underline">{d ? "Mudar decisão" : "Decidir"}</summary>
                            <div className="mt-2">
                              <Formulario acao={registrarDestino} botao="Registrar decisão" variante="normal">
                                <input type="hidden" name="veiculo" value={l.veiculo_id} />
                                <Escolha rotulo="Destino" name="destino" required defaultValue="">
                                  <option value="" disabled>
                                    Escolha
                                  </option>
                                  {Object.entries(DESTINOS).map(([k, n]) => (
                                    <option key={k} value={k}>
                                      {n}
                                    </option>
                                  ))}
                                </Escolha>
                                <Campo rotulo="Justificativa" name="justificativa" required minLength={15} maxLength={300} />
                              </Formulario>
                            </div>
                          </details>
                        ) : (
                          !d && <span className="text-muted">A decidir</span>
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
