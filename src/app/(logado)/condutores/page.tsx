import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { cnhPorFinal, cpfPorMeio, CURSOS, situacaoCnh, VINCULOS } from "@/lib/condutores/condutores";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Condutores · FROTTA" };

export default async function Condutores() {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "guarda");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const { data, error } = await (await clienteSessao())!
    .from("condutores")
    .select("id, nome, matricula, vinculo, cpf_meio, cnh_final, cnh_categoria, cnh_validade, cursos, ativo, unidades(nome)")
    .is("excluido_em", null)
    .order("nome")
    // shortcut: 500 condutores; mais que isso pede busca (9d).
    .limit(500);
  if (error) throw new Error("Não foi possível carregar os condutores.");
  const dia = hoje();
  const ativos = data.filter((c) => c.ativo);
  const vencidas = ativos.filter((c) => situacaoCnh(c.cnh_validade, dia).vencida).length;

  return (
    <>
      <Cabecalho titulo="Condutores" texto={`${ativos.length} ativo${ativos.length === 1 ? "" : "s"}. ${vencidas ? `${vencidas} com CNH vencida: não entram em escala nem saem com veículo.` : "Todos com CNH em dia."}`}>
        {gestor && (
          <Link href="/condutores/novo" className={LINK_PRINCIPAL}>
            Novo condutor
          </Link>
        )}
      </Cabecalho>
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Lista de condutores
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nenhum condutor cadastrado.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de condutores">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Secretaria</th>
                  <th scope="col">Vínculo</th>
                  <th scope="col">CPF</th>
                  <th scope="col">CNH</th>
                  <th scope="col">Validade</th>
                  <th scope="col">Cursos</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {data.map((c) => {
                  const cnh = situacaoCnh(c.cnh_validade, dia);
                  const un = Array.isArray(c.unidades) ? c.unidades[0] : c.unidades;
                  return (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/condutores/${c.id}`} className="underline">
                          {c.nome}
                        </Link>
                      </td>
                      <td>{un?.nome}</td>
                      <td>{VINCULOS[c.vinculo as keyof typeof VINCULOS]}</td>
                      <td className="tabular-nums">{cpfPorMeio(c.cpf_meio)}</td>
                      <td className="tabular-nums">
                        {c.cnh_categoria} {cnhPorFinal(c.cnh_final)}
                      </td>
                      <td className="tabular-nums">{br(c.cnh_validade)}</td>
                      <td>{c.cursos.map((k: string) => CURSOS[k as keyof typeof CURSOS]).join(", ") || "Nenhum"}</td>
                      <td>
                        {!c.ativo ? <Situacao nivel="neutro" texto="Desativado" /> : <Situacao nivel={cnh.nivel} texto={cnh.texto} />}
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
