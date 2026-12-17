import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { encerrarSubstituicao, registrarSubstituicao } from "@/lib/preventivo/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Veículo substituto · FROTTA" };

export default async function Substituicoes() {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "administrador");
  const supabase = (await clienteSessao())!;
  const [lista, veiculos] = await Promise.all([
    supabase.from("substituicoes").select("id, parado_id, substituto_id, motivo, inicio, fim_previsto, encerrada_em, situacao").order("criado_em", { ascending: false }).limit(200),
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
  ]);
  if (lista.error || veiculos.error) throw new Error("Não foi possível carregar as substituições.");
  const nome = new Map(veiculos.data.map((v) => [v.id, `${v.placa ?? "Sem placa"}, ${v.marca} ${v.modelo}`]));
  const pode = pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Veículo substituto" texto="Registro formal de quem cobre um veículo parado na oficina. O substituto não pode estar em outra substituição." />
      {pode && (
        <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
          <h2 id="t-nova" className="text-lg">
            Nova substituição
          </h2>
          <Formulario acao={registrarSubstituicao} botao="Registrar" variante="destaque" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Escolha rotulo="Veículo parado" name="parado" required>
                <option value="">Escolha</option>
                {veiculos.data.map((v) => (
                  <option key={v.id} value={v.id}>
                    {nome.get(v.id)}
                  </option>
                ))}
              </Escolha>
              <Escolha rotulo="Substituto" name="substituto" required>
                <option value="">Escolha</option>
                {veiculos.data.map((v) => (
                  <option key={v.id} value={v.id}>
                    {nome.get(v.id)}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Motivo (ordem de serviço)" name="motivo" required minLength={5} maxLength={200} />
              <Campo rotulo="Começa" name="inicio" type="date" required defaultValue={dia} />
              <Campo rotulo="Termina (previsão, opcional)" name="fim" type="date" />
            </div>
          </Formulario>
        </Painel>
      )}
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Substituições
        </h2>
        {lista.data.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma substituição registrada.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de substituições">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Veículo parado</th>
                  <th scope="col">Substituto</th>
                  <th scope="col">Motivo</th>
                  <th scope="col">Período</th>
                  <th scope="col">Situação</th>
                  {pode && <th scope="col">Ação</th>}
                </tr>
              </thead>
              <tbody>
                {lista.data.map((s) => (
                  <tr key={s.id}>
                    <td>{nome.get(s.parado_id)}</td>
                    <td>{nome.get(s.substituto_id)}</td>
                    <td>{s.motivo}</td>
                    <td className="tabular-nums">
                      {br(s.inicio)} a {s.encerrada_em ? br(s.encerrada_em) : s.fim_previsto ? `${br(s.fim_previsto)} (previsto)` : "em aberto"}
                    </td>
                    <td>
                      <Situacao nivel={s.situacao === "ativa" ? "aviso" : "neutro"} texto={s.situacao === "ativa" ? "Em andamento" : "Encerrada"} />
                    </td>
                    {pode && (
                      <td>
                        {s.situacao === "ativa" ? (
                          <Formulario acao={encerrarSubstituicao} botao="Encerrar" variante="normal">
                            <input type="hidden" name="id" value={s.id} />
                            <Campo rotulo="Data do fim" name="data" type="date" max={dia} defaultValue={dia} required />
                          </Formulario>
                        ) : (
                          "-"
                        )}
                      </td>
                    )}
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
