import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { destinar } from "@/lib/frota/acoes-destinacao";
import { br, um } from "@/lib/frota/comum";
import { unidadesDoAno } from "@/lib/frota/opcoes";
import { FINALIDADES } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Opcoes } from "@/ui/Opcoes";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Destinação e baixa · FROTTA" };

type Linha = {
  id: string;
  veiculo_id: string;
  data_inclusao: string;
  odometro: number;
  finalidade: string;
  exercicio: number;
  veiculos: { placa: string | null; marca: string; modelo: string };
  unidades_orcamentarias: { nome: string };
  baixas: { id: string }[];
};

export default async function Destinacoes() {
  const pessoa = await exigirSessao();
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const ano = Number(dia.slice(0, 4));
  const [destinacoes, veiculos, desteAno, doAnterior] = await Promise.all([
    supabase
      .from("destinacoes")
      .select("id, veiculo_id, data_inclusao, odometro, finalidade, exercicio, veiculos(placa, marca, modelo), unidades_orcamentarias(nome), baixas(id)")
      .order("data_inclusao", { ascending: false }),
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa"),
    unidadesDoAno(supabase, ano),
    // Quem entrou em dezembro e só é lançado agora vai no ano anterior.
    unidadesDoAno(supabase, ano - 1),
  ]);
  const unidades = [...desteAno.map((u) => [u.id, `${u.nome} (${ano})`] as const), ...doAnterior.map((u) => [u.id, `${u.nome} (${ano - 1})`] as const)];
  if (destinacoes.error || veiculos.error) throw new Error("Não foi possível carregar as destinações.");
  const todas = destinacoes.data as unknown as Linha[];
  // Ativa: sem baixa e do ano mais novo do veículo.
  const maisNovo = new Map<string, number>();
  for (const d of todas) maisNovo.set(d.veiculo_id, Math.max(d.exercicio, maisNovo.get(d.veiculo_id) ?? 0));
  const ativas = todas.filter((d) => !um(d.baixas) && d.exercicio === maisNovo.get(d.veiculo_id));
  const gestor = pessoa.papeis.includes("gestor_geral");

  return (
    <>
      <Cabecalho titulo="Destinação e baixa" texto="Em qual unidade cada veículo está e para quê (SIM 992 e 993).">
        {gestor && (
          <Link href="/destinacao/virada" className={LINK_NORMAL}>
            Virada de ano
          </Link>
        )}
      </Cabecalho>

      <Painel aria-label="Destinações ativas">
        {ativas.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma destinação ativa.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de destinações">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Placa</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Unidade e finalidade</th>
                  <th scope="col">Desde</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {ativas.map((d) => (
                  <tr key={d.id}>
                    <td>{d.veiculos.placa ?? "Sem placa"}</td>
                    <td>
                      {d.veiculos.marca} {d.veiculos.modelo}
                    </td>
                    <td>
                      {d.unidades_orcamentarias.nome}
                      <br />
                      <span className="text-xs text-muted">
                        {FINALIDADES[d.finalidade as keyof typeof FINALIDADES]} · {d.exercicio}
                      </span>
                    </td>
                    <td>
                      {br(d.data_inclusao)}
                      <br />
                      <span className="text-xs text-muted tabular-nums">{d.odometro.toLocaleString("pt-BR")} km</span>
                    </td>
                    <td className="whitespace-nowrap">
                      <Link href={`/destinacao/${d.id}`} className="underline underline-offset-4">
                        Ver
                      </Link>
                      {gestor && (
                        <>
                          {" · "}
                          <Link href={`/veiculos/${d.veiculo_id}/baixa?destinacao=${d.id}`} className="underline underline-offset-4">
                            Dar baixa
                          </Link>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>

      {gestor && (
        <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
          <h2 id="t-nova" className="text-lg">Nova destinação</h2>
          {unidades.length === 0 ? (
            <p className="text-muted">Não há unidades orçamentárias em {ano}. O administrador importa em Órgãos e unidades.</p>
          ) : (
            <Formulario acao={destinar} botao="Salvar destinação" limpar>
              <div className="grid gap-4 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">
                <Escolha rotulo="Veículo" name="veiculo_id" required defaultValue="">
                  <Opcoes lista={veiculos.data.map((v) => [v.id, `${v.placa ?? "Sem placa"} · ${v.marca} ${v.modelo}`] as const)} />
                </Escolha>
                <Escolha rotulo="Órgão e unidade orçamentária" name="uo_id" required defaultValue="">
                  <Opcoes lista={unidades} />
                </Escolha>
                <Campo rotulo="Data de inclusão" name="data" type="date" required max={dia} />
                <Escolha rotulo="Finalidade" name="finalidade" required defaultValue="">
                  <Opcoes lista={Object.entries(FINALIDADES)} />
                </Escolha>
                <Campo rotulo="Hodômetro na inclusão (km)" name="odometro" required inputMode="numeric" maxLength={6} />
                <Escolha rotulo="Mais de uma unidade paga este veículo?" name="rateio" defaultValue="false">
                  <option value="false">Não</option>
                  <option value="true">Sim, é uma segunda destinação</option>
                </Escolha>
              </div>
            </Formulario>
          )}
        </Painel>
      )}

      {pessoa.papeis.some((p) => p === "gestor_geral" || p === "controle_interno") && (
        <Painel aria-labelledby="t-sim" className="grid max-w-[560px] gap-4 p-5">
          <h2 id="t-sim" className="text-lg">Arquivos do SIM da frota</h2>
          <p className="text-[13px] text-muted">Baixa o pacote do mês (989 a 993) ou mostra o que precisa ser corrigido.</p>
          <form method="get" action="/veiculos/sim" className="grid gap-3">
            <Campo rotulo="Mês da remessa" name="mes" type="month" required defaultValue={dia.slice(0, 7)} />
            <Botao type="submit" variante="normal">
              Gerar arquivos
            </Botao>
          </form>
        </Painel>
      )}
    </>
  );
}
