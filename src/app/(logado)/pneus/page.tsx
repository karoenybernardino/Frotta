import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { br } from "@/lib/frota/comum";
import { fazerRodizio, instalarPneu, medirSulco } from "@/lib/preventivo/acoes";
import { situacaoPneu, SULCO_ILEGAL } from "@/lib/preventivo/preventivo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Pneus · FROTTA" };

type Pneu = { id: string; veiculo_id: string; posicao: string; numero_fogo: string; marca_medida: string; km_instalacao: number; data_instalacao: string; sulco_mm: string; atual: number };

export default async function Pneus() {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "administrador");
  const supabase = (await clienteSessao())!;
  const [pneus, veiculos] = await Promise.all([
    supabase.rpc("pneus_com_km"),
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
  ]);
  if (pneus.error || veiculos.error) throw new Error("Não foi possível carregar os pneus.");
  const lista = (pneus.data ?? []) as Pneu[];
  const nome = new Map(veiculos.data.map((v) => [v.id, `${v.placa ?? "Sem placa"}, ${v.marca} ${v.modelo}`]));
  const pode = pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");

  return (
    <>
      <Cabecalho titulo="Pneus" texto={`Posição, km rodados e sulco de cada pneu. Sulco abaixo de ${String(SULCO_ILEGAL).replace(".", ",")} mm é ilegal.`} />
      {pode && (
        <div className="grid items-start gap-4 min-[900px]:grid-cols-2">
          <Painel aria-labelledby="t-troca" className="grid gap-4 p-5">
            <h2 id="t-troca" className="text-lg">
              Registrar troca ou pneu novo
            </h2>
            <Formulario acao={instalarPneu} botao="Registrar pneu" variante="destaque" limpar>
              <Escolha rotulo="Veículo" name="veiculo" required>
                <option value="">Escolha</option>
                {veiculos.data.map((v) => (
                  <option key={v.id} value={v.id}>
                    {nome.get(v.id)}
                  </option>
                ))}
              </Escolha>
              <div className="grid gap-4 min-[700px]:grid-cols-2">
                <Campo rotulo="Posição" name="posicao" required maxLength={20} placeholder="DE" dica="Ex.: DE, DD, TE, TD. Quem estava ali sai." />
                <Campo rotulo="Número de fogo" name="fogo" required maxLength={20} />
                <Campo rotulo="Marca e medida" name="marca" maxLength={60} />
                <Campo rotulo="Km do veículo" name="km" inputMode="numeric" required />
                <Campo rotulo="Sulco (mm)" name="sulco" inputMode="decimal" required />
              </div>
            </Formulario>
          </Painel>
          <Painel aria-labelledby="t-rod" className="grid gap-4 p-5">
            <h2 id="t-rod" className="text-lg">
              Rodízio
            </h2>
            <Formulario acao={fazerRodizio} botao="Fazer rodízio" variante="principal">
              <Escolha rotulo="Pneu" name="a" required>
                <option value="">Escolha</option>
                {lista.map((p) => (
                  <option key={p.id} value={p.id}>
                    {nome.get(p.veiculo_id)} · {p.posicao} · {p.numero_fogo}
                  </option>
                ))}
              </Escolha>
              <Escolha rotulo="Trocar com" name="b" required dica="Tem de ser do mesmo veículo.">
                <option value="">Escolha</option>
                {lista.map((p) => (
                  <option key={p.id} value={p.id}>
                    {nome.get(p.veiculo_id)} · {p.posicao} · {p.numero_fogo}
                  </option>
                ))}
              </Escolha>
            </Formulario>
          </Painel>
        </div>
      )}
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Pneus em uso
        </h2>
        {lista.length === 0 ? (
          <p className="p-5 text-muted">Nenhum pneu registrado.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de pneus">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Veículo</th>
                  <th scope="col">Posição</th>
                  <th scope="col">Número de fogo</th>
                  <th scope="col">Marca e medida</th>
                  <th scope="col">Instalado</th>
                  <th scope="col">Km rodados</th>
                  <th scope="col">Sulco</th>
                  <th scope="col">Situação</th>
                  {pode && <th scope="col">Medir</th>}
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => {
                  const s = situacaoPneu(Number(p.sulco_mm));
                  return (
                    <tr key={p.id}>
                      <td>{nome.get(p.veiculo_id)}</td>
                      <td>{p.posicao}</td>
                      <td>{p.numero_fogo}</td>
                      <td>{p.marca_medida || "-"}</td>
                      <td className="tabular-nums">{br(p.data_instalacao)}</td>
                      <td className="tabular-nums">{p.atual - p.km_instalacao}</td>
                      <td className="tabular-nums">{p.sulco_mm} mm</td>
                      <td>
                        <Situacao nivel={s.nivel} texto={s.rotulo} />
                      </td>
                      {pode && (
                        <td>
                          <Formulario acao={medirSulco} botao="Salvar medida" variante="normal">
                            <input type="hidden" name="pneu" value={p.id} />
                            <Campo rotulo="Sulco hoje (mm)" name="sulco" inputMode="decimal" required />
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
