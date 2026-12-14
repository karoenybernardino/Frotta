import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { virarExercicio } from "@/lib/frota/acoes-destinacao";
import { um } from "@/lib/frota/comum";
import { FINALIDADES } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Virada de exercício · FROTTA" };

type Linha = {
  id: string;
  veiculo_id: string;
  exercicio: number;
  finalidade: string;
  veiculos: { placa: string | null; modelo: string; odometro: number; leituras: { data: string; odometro: number }[] };
  unidades_orcamentarias: { nome: string };
  baixas: { id: string }[];
};

export default async function Virada() {
  await exigirPapel("gestor_geral");
  const ano = Number(hoje().slice(0, 4));
  const corte = `${ano - 1}-12-31`;
  const { data, error } = await (await clienteSessao())!
    .from("destinacoes")
    .select("id, veiculo_id, exercicio, finalidade, veiculos(placa, modelo, odometro, leituras(data, odometro)), unidades_orcamentarias(nome), baixas(id)")
    .in("exercicio", [ano - 1, ano]);
  if (error) throw new Error("Não foi possível carregar as destinações.");
  const linhas = data as unknown as Linha[];
  const viradas = new Set(linhas.filter((d) => d.exercicio === ano).map((d) => d.veiculo_id));
  const faltam = linhas
    .filter((d) => d.exercicio === ano - 1 && !um(d.baixas) && !viradas.has(d.veiculo_id))
    .sort((a, b) => (a.veiculos.placa ?? "").localeCompare(b.veiculos.placa ?? ""));

  return (
    <>
      <Cabecalho titulo={`Virada para ${ano}`} texto={`Toda a frota é destinada de novo, com o hodômetro de 31/12/${ano - 1}. Unidade e finalidade são copiadas de ${ano - 1}.`}>
        <Link href="/destinacao" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <Painel aria-label="Conferir hodômetros" className="p-5">
        {/* O formulário fica sempre na tela para o aviso de sucesso não sumir com a lista. */}
        <Formulario acao={virarExercicio} botao={`Gerar destinações de ${ano}`}>
          <input type="hidden" name="ano" value={ano} />
          {faltam.length === 0 ? (
            <p className="text-muted">Nenhum veículo esperando a virada de {ano}.</p>
          ) : (
            <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de veículos da virada">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Placa</th>
                    <th scope="col">Unidade e finalidade</th>
                    <th scope="col">Hodômetro em 31/12/{ano - 1}</th>
                  </tr>
                </thead>
                <tbody>
                  {faltam.map((d) => {
                    const ultima = Math.max(d.veiculos.odometro, ...d.veiculos.leituras.filter((l) => l.data <= corte).map((l) => l.odometro));
                    const placa = d.veiculos.placa ?? d.veiculos.modelo;
                    return (
                      <tr key={d.id}>
                        <td>{placa}</td>
                        <td>
                          {d.unidades_orcamentarias.nome}, {FINALIDADES[d.finalidade as keyof typeof FINALIDADES]}
                        </td>
                        <td>
                          <input
                            name={`km_${d.id}`}
                            aria-label={`Hodômetro de ${placa} em 31/12`}
                            defaultValue={ultima}
                            required
                            inputMode="numeric"
                            maxLength={6}
                            className="min-h-[42px] w-32 rounded-[10px] border border-border-forte bg-surface px-3 text-text tabular-nums"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Formulario>
      </Painel>
    </>
  );
}
