import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { situacaoCnh } from "@/lib/condutores/condutores";
import { hoje } from "@/lib/entidade/regras";
import { um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { trocarMotorista } from "@/lib/uso/acoes";
import { opcoes } from "@/lib/uso/dados";
import { diaValido, limitesDoDia } from "@/lib/uso/dia";
import { horaLocal } from "@/lib/uso/uso";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Escala · FROTTA" };

export default async function Escala({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const pessoa = await exigirSessao();
  const decide = pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");
  const dia = diaValido((await searchParams).dia, hoje());
  const { de, ate } = limitesDoDia(dia);
  const [{ data, error }, { condutores }] = await Promise.all([
    (await clienteSessao())!
      .from("agendamentos")
      .select("id, inicio, fim, destino, motivo, origem, condutor_id, veiculos(placa, modelo)")
      .eq("situacao", "ativa")
      .lt("inicio", ate)
      .gt("fim", de)
      .order("inicio"),
    opcoes(),
  ]);
  if (error) throw new Error("Não foi possível carregar a escala.");
  const nomes = new Map(condutores.map((c) => [c.id, c.nome]));
  const vencimento = hoje();

  return (
    <>
      <Cabecalho titulo="Escala do dia" texto="Cada linha é um veículo com o motorista dele. Uma pessoa não fica em dois veículos ao mesmo tempo.">
        <Link href="/uso/reservas" className={LINK_NORMAL}>
          Reservar veículo
        </Link>
      </Cabecalho>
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
      <Painel aria-labelledby="t-escala">
        <h2 id="t-escala" className="border-b border-border p-4 text-lg">
          Saídas do dia
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma saída reservada neste dia.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela da escala">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Horário</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Motorista</th>
                  <th scope="col">Destino</th>
                  <th scope="col">Origem</th>
                  {decide && <th scope="col">Trocar motorista</th>}
                </tr>
              </thead>
              <tbody>
                {data.map((a) => {
                  const v = um(a.veiculos as { placa: string | null; modelo: string } | { placa: string | null; modelo: string }[] | null);
                  return (
                    <tr key={a.id}>
                      <td className="tabular-nums">
                        {horaLocal(a.inicio)} às {horaLocal(a.fim)}
                      </td>
                      <td>{v?.placa ?? v?.modelo}</td>
                      <td>{nomes.get(a.condutor_id) ?? "Motorista"}</td>
                      <td>{a.destino}</td>
                      <td>{a.origem === "solicitacao" ? "Pedido aprovado" : "Reserva direta"}</td>
                      {decide && (
                        <td>
                          <Formulario acao={trocarMotorista} botao="Trocar" variante="normal">
                            <input type="hidden" name="id" value={a.id} />
                            <Escolha rotulo="Novo motorista" name="condutor" required>
                              <option value="">Escolha</option>
                              {condutores
                                .filter((c) => c.id !== a.condutor_id && !situacaoCnh(c.cnh_validade, vencimento).vencida)
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.nome}
                                  </option>
                                ))}
                            </Escolha>
                          </Formulario>
                        </td>
                      )}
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
