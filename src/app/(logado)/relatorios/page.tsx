import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { consulta, lerFiltros, montar, podeVer, primeiroDe, RELATORIOS, type IdRelatorio } from "@/lib/relatorios/pedido";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Exportar } from "@/ui/Exportar";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Relatório · FROTTA" };

export default async function Relatorios({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const pessoa = await exigirSessao();
  const padrao = primeiroDe(pessoa.papeis);
  if (!pessoa.entidadeId || !padrao) redirect("/inicio");
  const f = lerFiltros(await searchParams, padrao);
  if (!podeVer(f.rel, pessoa.papeis)) redirect("/relatorios");
  const usa = RELATORIOS[f.rel].filtros as readonly string[];
  const supabase = (await clienteSessao())!;
  // O prefeito não lê a frota: para ele a lista de filtro vem vazia e o filtro some.
  const [relatorio, frota, condutores, fornecedores] = await Promise.all([
    montar(supabase, f),
    supabase.from("veiculos_situacao").select("id, placa, modelo, uo_nome").order("placa").limit(1000),
    usa.includes("condutor") ? supabase.from("condutores").select("id, nome").order("nome").limit(1000) : null,
    usa.includes("fornecedor") ? supabase.from("fornecedores").select("id, nome").order("nome").limit(1000) : null,
  ]);
  if (!relatorio || frota.error) throw new Error("Não foi possível gerar o relatório.");
  const secretarias = [...new Set(frota.data.flatMap((u) => u.uo_nome ?? []))].sort();
  const mes = (m: string) => `${m.slice(0, 4)}-${m.slice(4)}`;

  return (
    <>
      <Cabecalho titulo={relatorio.titulo} texto={relatorio.texto}>
        <Exportar consulta={consulta(f)} />
      </Cabecalho>
      <Painel aria-label="Filtros" className="p-4 print:hidden">
        <form className="flex flex-wrap items-end gap-3" role="search">
          <Escolha rotulo="Relatório" name="rel" defaultValue={f.rel}>
            {(Object.keys(RELATORIOS) as IdRelatorio[])
              .filter((r) => podeVer(r, pessoa.papeis))
              .map((r) => (
                <option key={r} value={r}>
                  {RELATORIOS[r].nome}
                </option>
              ))}
          </Escolha>
          {usa.includes("de") && <Campo rotulo="De" type="month" name="de" defaultValue={mes(f.de)} />}
          {usa.includes("mes") && <Campo rotulo={usa.includes("de") ? "Até" : "Período"} type="month" name="mes" defaultValue={mes(f.mes)} />}
          {usa.includes("secretaria") && secretarias.length > 0 && (
            <Escolha rotulo="Secretaria" name="secretaria" defaultValue={f.secretaria}>
              <option value="">Todas</option>
              {secretarias.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Escolha>
          )}
          {usa.includes("veiculo") && frota.data.length > 0 && (
            <Escolha rotulo="Veículo" name="veiculo" defaultValue={f.veiculo}>
              <option value="">Todos</option>
              {frota.data.map((v) => (
                <option key={v.id} value={v.id!}>
                  {`${v.placa ?? "Sem placa"} ${v.modelo}`}
                </option>
              ))}
            </Escolha>
          )}
          {([["condutor", "Condutor", condutores?.data, f.condutor], ["fornecedor", "Fornecedor", fornecedores?.data, f.fornecedor]] as const).map(
            ([campo, rotulo, lista, atual]) =>
              lista && lista.length > 0 ? (
                <Escolha key={campo} rotulo={rotulo} name={campo} defaultValue={atual}>
                  <option value="">Todos</option>
                  {lista.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nome}
                    </option>
                  ))}
                </Escolha>
              ) : null,
          )}
          <Botao type="submit" className="min-h-[42px]">
            Ver relatório
          </Botao>
        </form>
      </Painel>
      <Painel aria-label="Resultado do relatório">
        {relatorio.linhas.length === 0 ? (
          <p className="p-5 text-muted">Nada neste filtro. Mude o período ou a secretaria.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Resultado do relatório">
            <table className="tabela">
              <thead>
                <tr>
                  {relatorio.cabecalho.map((c, i) => (
                    <th key={c} scope="col" className={relatorio.numericas.includes(i) ? "text-right" : undefined}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {relatorio.linhas.map((l, i) => (
                  <tr key={i}>
                    {l.map((v, j) => (
                      <td key={j} className={relatorio.numericas.includes(j) ? "text-right tabular-nums" : undefined}>
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {relatorio.total && (
                <tfoot>
                  <tr className="font-semibold">
                    {relatorio.total.map((v, j) => (
                      <td key={j} className={relatorio.numericas.includes(j) ? "text-right tabular-nums" : undefined}>
                        {v}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
        <p className="border-t border-border p-3 text-xs text-muted">{relatorio.nota}</p>
      </Painel>
    </>
  );
}
