import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { situacaoCnh } from "@/lib/condutores/condutores";
import { hoje } from "@/lib/entidade/regras";
import { um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { registrarEntrada, registrarSaida } from "@/lib/uso/acoes";
import { opcoes } from "@/lib/uso/dados";
import { diaHoraLocal } from "@/lib/uso/uso";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Garagem · FROTTA" };

export default async function Garagem() {
  await exigirPapel("guarda", "responsavel_transporte", "gestor_geral");
  const dia = hoje();
  const { veiculos, condutores } = await opcoes();
  const { data, error } = await (await clienteSessao())!
    .from("viagens")
    .select("id, veiculo_id, condutor_id, saida_em, odometro_saida, veiculos(placa, modelo)")
    .is("retorno_em", null)
    .order("saida_em");
  if (error) throw new Error("Não foi possível carregar a garagem.");
  const fora = new Set(data.map((v) => v.veiculo_id));
  const nomes = new Map(condutores.map((c) => [c.id, c.nome]));

  return (
    <>
      <Cabecalho titulo="Garagem" texto={`${data.length} veículo${data.length === 1 ? "" : "s"} fora. A saída e a entrada guardam hora e hodômetro; o hodômetro nunca volta.`} />
      <Painel aria-labelledby="t-saida" className="grid gap-4 p-5">
        <h2 id="t-saida" className="text-lg">
          Registrar saída
        </h2>
        <Formulario acao={registrarSaida} botao="Registrar saída" variante="destaque" limpar>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Escolha rotulo="Veículo" name="veiculo" required>
              <option value="">Escolha</option>
              {veiculos
                .filter((v) => !fora.has(v.id))
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                  </option>
                ))}
            </Escolha>
            <Escolha rotulo="Quem leva" name="condutor" required dica="Quem guarda os veículos não registra a própria saída.">
              <option value="">Escolha</option>
              {condutores.map((c) => (
                <option key={c.id} value={c.id} disabled={situacaoCnh(c.cnh_validade, dia).vencida}>
                  {c.nome}
                  {situacaoCnh(c.cnh_validade, dia).vencida ? " (CNH vencida)" : ""}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Hodômetro (km)" className="w-32" name="odometro" required inputMode="numeric" maxLength={6} />
          </div>
        </Formulario>
      </Painel>

      <Painel aria-labelledby="t-fora">
        <h2 id="t-fora" className="border-b border-border p-4 text-lg">
          Veículos fora
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Todos os veículos estão na garagem.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de veículos fora">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Veículo</th>
                  <th scope="col">Motorista</th>
                  <th scope="col">Saiu em</th>
                  <th scope="col">Hodômetro na saída</th>
                  <th scope="col">Entrada</th>
                </tr>
              </thead>
              <tbody>
                {data.map((v) => {
                  const ve = um(v.veiculos as { placa: string | null; modelo: string } | { placa: string | null; modelo: string }[] | null);
                  return (
                    <tr key={v.id}>
                      <td>{ve?.placa ?? ve?.modelo}</td>
                      <td>{nomes.get(v.condutor_id) ?? "Motorista"}</td>
                      <td className="tabular-nums">{diaHoraLocal(v.saida_em)}</td>
                      <td className="tabular-nums">{v.odometro_saida.toLocaleString("pt-BR")} km</td>
                      <td>
                        <Formulario acao={registrarEntrada} botao="Registrar entrada" variante="normal" linha>
                          <input type="hidden" name="id" value={v.id} />
                          <Campo rotulo="Hodômetro (km)" className="w-32" name="odometro" required inputMode="numeric" maxLength={6} />
                          <label className="inline-flex items-center gap-2 text-[13px]">
                            <input type="checkbox" name="pernoite" value="sim" />
                            Pernoite fora
                          </label>
                        </Formulario>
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
