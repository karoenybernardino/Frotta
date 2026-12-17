import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { br } from "@/lib/frota/comum";
import { hoje } from "@/lib/entidade/regras";
import { atualizarHorimetro, desligarPlano, registrarRevisao, salvarPlano } from "@/lib/preventivo/acoes";
import { MEDIDAS, situacaoPlano } from "@/lib/preventivo/preventivo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Planos preventivos · FROTTA" };

type Linha = { id: string; veiculo_id: string; item: string; medido_em: string; intervalo: number; ultima_data: string | null; ultima_leitura: number | null; atual: number | null; hoje: string };

export default async function Planos() {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "administrador");
  const supabase = (await clienteSessao())!;
  const [planos, veiculos] = await Promise.all([
    supabase.rpc("planos_com_leitura"),
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
  ]);
  if (planos.error || veiculos.error) throw new Error("Não foi possível carregar os planos.");
  const nome = new Map(veiculos.data.map((v) => [v.id, `${v.placa ?? "Sem placa"}, ${v.marca} ${v.modelo}`]));
  const pode = pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Planos preventivos" texto="Revisões por km, por tempo ou por horas. O alerta vem quando falta 10% do intervalo." />
      {pode && (
        <Painel aria-labelledby="t-novo" className="grid gap-4 p-5">
          <h2 id="t-novo" className="text-lg">
            Novo plano
          </h2>
          <Formulario acao={salvarPlano} botao="Salvar plano" variante="destaque" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Escolha rotulo="Veículo" name="veiculo" required>
                <option value="">Escolha</option>
                {veiculos.data.map((v) => (
                  <option key={v.id} value={v.id}>
                    {nome.get(v.id)}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Item" name="item" required maxLength={60} placeholder="Troca de óleo" />
              <Escolha rotulo="Medido em" name="medido_em" required defaultValue="km">
                {Object.entries(MEDIDAS).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="A cada" name="intervalo" inputMode="numeric" required dica="Na unidade escolhida: 10000 km, 6 meses, 250 horas." />
              <Campo rotulo="Feito pela última vez em (data)" name="data" type="date" max={dia} dica="Obrigatória para plano em meses." />
              <Campo rotulo="Leitura da última revisão" name="leitura" inputMode="numeric" dica="Km ou horas. Obrigatória para km e horas." />
            </div>
          </Formulario>
        </Painel>
      )}
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Planos ativos
        </h2>
        {(planos.data as Linha[]).length === 0 ? (
          <p className="p-5 text-muted">Nenhum plano ainda.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de planos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Veículo</th>
                  <th scope="col">Item</th>
                  <th scope="col">A cada</th>
                  <th scope="col">Última</th>
                  <th scope="col">Falta</th>
                  <th scope="col">Situação</th>
                  {pode && <th scope="col">Ações</th>}
                </tr>
              </thead>
              <tbody>
                {(planos.data as Linha[]).map((p) => {
                  const s = situacaoPlano(p);
                  return (
                    <tr key={p.id}>
                      <td>{nome.get(p.veiculo_id)}</td>
                      <td>{p.item}</td>
                      <td className="tabular-nums">
                        {p.intervalo} {p.medido_em}
                      </td>
                      <td className="tabular-nums">{p.medido_em === "meses" ? br(p.ultima_data ?? "") : `${p.ultima_leitura} ${p.medido_em}`}</td>
                      <td className="tabular-nums">{s.falta == null ? "-" : `${Math.max(s.falta, 0)} ${s.unidade}`}</td>
                      <td>
                        <Situacao nivel={s.nivel} texto={s.rotulo} />
                      </td>
                      {pode && (
                        <td>
                          <div className="grid gap-2">
                            <Formulario acao={registrarRevisao} botao="Revisão feita" variante="normal">
                              <input type="hidden" name="plano" value={p.id} />
                              <div className="grid gap-2 min-[700px]:grid-cols-2">
                                <Campo rotulo="Data" name="data" type="date" max={dia} defaultValue={dia} required />
                                {p.medido_em !== "meses" && <Campo rotulo={`Leitura (${p.medido_em})`} name="leitura" inputMode="numeric" defaultValue={p.atual ?? ""} required />}
                              </div>
                            </Formulario>
                            {p.medido_em === "horas" && (
                              <Formulario acao={atualizarHorimetro} botao="Atualizar horímetro" variante="normal">
                                <input type="hidden" name="plano" value={p.id} />
                                <Campo rotulo="Horímetro hoje" name="leitura" inputMode="numeric" defaultValue={p.atual ?? ""} required />
                              </Formulario>
                            )}
                            <Formulario acao={desligarPlano} botao="Desligar plano" variante="normal">
                              <input type="hidden" name="id" value={p.id} />
                            </Formulario>
                          </div>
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
