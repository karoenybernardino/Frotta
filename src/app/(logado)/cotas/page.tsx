import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { definirCota, desativarCota } from "@/lib/requisicoes/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Cotas · FROTTA" };

export default async function Cotas() {
  const pessoa = await exigirPapel("gestor_geral", "administrador", "controle_interno");
  const supabase = (await clienteSessao())!;
  const [cotas, veiculos, unidades] = await Promise.all([
    supabase.rpc("cotas_com_consumo"),
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
    supabase.from("unidades").select("id, nome").order("nome"),
  ]);
  if (cotas.error || veiculos.error || unidades.error) throw new Error("Não foi possível carregar as cotas.");
  const nomeVeiculo = new Map(veiculos.data.map((v) => [v.id, `${v.placa ?? "Sem placa"}, ${v.marca} ${v.modelo}`]));
  const nomeUnidade = new Map(unidades.data.map((u) => [u.id, u.nome]));
  const podeMudar = pessoa.papeis.includes("gestor_geral");
  const linhas = (cotas.data ?? []) as { id: string; veiculo_id: string | null; unidade_id: string | null; litros_mes: number; consumido: number }[];

  return (
    <>
      <Cabecalho titulo="Cotas de combustível" texto="Limite de litros por mês, por veículo ou por secretaria. O consumo soma o que foi abastecido e o que está autorizado e ainda vale." />
      {podeMudar && (
        <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
          <h2 id="t-nova" className="text-lg">
            Definir cota
          </h2>
          <Formulario acao={definirCota} botao="Salvar cota" variante="destaque">
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Escolha rotulo="Veículo" name="veiculo">
                <option value="">Nenhum</option>
                {veiculos.data.map((v) => (
                  <option key={v.id} value={v.id}>
                    {nomeVeiculo.get(v.id)}
                  </option>
                ))}
              </Escolha>
              <Escolha rotulo="Ou secretaria" name="unidade">
                <option value="">Nenhuma</option>
                {unidades.data.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Litros por mês" name="litros" inputMode="decimal" required />
            </div>
          </Formulario>
        </Painel>
      )}
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Cotas ativas
        </h2>
        {linhas.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma cota definida.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de cotas">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Quem</th>
                  <th scope="col">Cota (L/mês)</th>
                  <th scope="col">Usado ou autorizado</th>
                  <th scope="col">Situação</th>
                  {podeMudar && <th scope="col">Ação</th>}
                </tr>
              </thead>
              <tbody>
                {linhas.map((c) => {
                  const uso = Number(c.consumido);
                  const pct = Math.round((uso / Number(c.litros_mes)) * 100);
                  return (
                    <tr key={c.id}>
                      <td>{c.veiculo_id ? nomeVeiculo.get(c.veiculo_id) : `Secretaria ${nomeUnidade.get(c.unidade_id ?? "") ?? ""}`}</td>
                      <td className="tabular-nums">{c.litros_mes}</td>
                      <td className="tabular-nums">
                        {uso} L ({pct}%)
                      </td>
                      <td>
                        <Situacao nivel={pct >= 100 ? "erro" : pct >= 80 ? "aviso" : "ok"} texto={pct >= 100 ? "Esgotada" : pct >= 80 ? "Perto do limite" : "Dentro da cota"} />
                      </td>
                      {podeMudar && (
                        <td>
                          <Formulario acao={desativarCota} botao="Desligar" variante="normal">
                            <input type="hidden" name="id" value={c.id} />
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
