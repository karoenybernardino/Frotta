import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { br, um } from "@/lib/frota/comum";
import { registrarNota } from "@/lib/requisicoes/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Notas do posto · FROTTA" };

const reais = (v: string | number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default async function NotasPosto({ searchParams }: { searchParams: Promise<{ anexos?: string }> }) {
  const pessoa = await exigirPapel("fiscal_contrato", "gestor_geral", "controle_interno", "administrador");
  const supabase = (await clienteSessao())!;
  const [notas, postos] = await Promise.all([
    supabase
      .from("notas_posto")
      .select("id, numero, inicio, fim, valor_nota, valor_sistema, litros_sistema, lancamentos, situacao, observacao, fornecedores(nome)")
      .order("criado_em", { ascending: false })
      .limit(200),
    supabase.from("fornecedores").select("id, nome").eq("tipo", "posto").order("nome"),
  ]);
  if (notas.error || postos.error) throw new Error("Não foi possível carregar as notas.");
  const { anexos } = await searchParams;
  const escolhida = notas.data.find((n) => n.id === anexos);
  const pode = pessoa.papeis.some((p) => p === "fiscal_contrato" || p === "gestor_geral");

  return (
    <>
      <Cabecalho titulo="Conferência da nota do posto" texto="Digite o valor da nota. O sistema soma os abastecimentos do posto no período e mostra a diferença." />
      {pode && (
        <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
          <h2 id="t-nova" className="text-lg">
            Registrar nota
          </h2>
          <Formulario acao={registrarNota} botao="Conferir e registrar" variante="destaque" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Escolha rotulo="Posto" name="fornecedor" required>
                <option value="">Escolha</option>
                {postos.data.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Número da nota" name="numero" required maxLength={40} />
              <Campo rotulo="Valor da nota (R$)" name="valor" inputMode="decimal" required />
              <Campo rotulo="Período: início" name="inicio" type="date" required />
              <Campo rotulo="Período: fim" name="fim" type="date" required />
              <Campo rotulo="Observação (opcional)" name="observacao" maxLength={300} />
            </div>
          </Formulario>
        </Painel>
      )}
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Notas registradas
        </h2>
        {notas.data.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma nota registrada.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de notas">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Nota</th>
                  <th scope="col">Posto</th>
                  <th scope="col">Período</th>
                  <th scope="col">Valor da nota</th>
                  <th scope="col">Valor no sistema</th>
                  <th scope="col">Diferença</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Comprovante</th>
                </tr>
              </thead>
              <tbody>
                {notas.data.map((n) => (
                  <tr key={n.id}>
                    <td>{n.numero}</td>
                    <td>{um(n.fornecedores as { nome: string } | { nome: string }[] | null)?.nome}</td>
                    <td className="tabular-nums">
                      {br(n.inicio)} a {br(n.fim)}
                    </td>
                    <td className="tabular-nums">{reais(n.valor_nota)}</td>
                    <td className="tabular-nums">
                      {reais(n.valor_sistema)} ({n.lancamentos} lanç.)
                    </td>
                    <td className="tabular-nums">{reais(Number(n.valor_nota) - Number(n.valor_sistema))}</td>
                    <td>
                      <Situacao nivel={n.situacao === "conferida" ? "ok" : "erro"} texto={n.situacao === "conferida" ? "Confere" : "Diverge"} />
                    </td>
                    <td>
                      <Link href={`/notas-posto?anexos=${n.id}`} className="underline">
                        {pode ? "Anexar ou ver" : "Ver"}<span className="sr-only">: nota {n.numero}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
      {escolhida && (
        <>
          <p className="font-semibold">Nota {escolhida.numero}</p>
          <Anexos dono="nota_posto" donoId={escolhida.id} podeEnviar={pode} />
        </>
      )}
    </>
  );
}
