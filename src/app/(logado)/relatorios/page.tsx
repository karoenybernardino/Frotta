import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { mesPedido } from "@/lib/fechamento/fechamento";
import { relatorioAbastecimento, relatorioSim } from "@/lib/relatorios/dados";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Imprimir } from "@/ui/Imprimir";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Relatório · FROTTA" };

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ rel?: string; mes?: string; secretaria?: string }> }) {
  await exigirPapel("gestor_geral", "controle_interno");
  const f = await searchParams;
  const sim = f.rel === "sim";
  const mes = mesPedido(f.mes, hoje());
  const secretaria = sim ? "" : (f.secretaria ?? "");
  const supabase = (await clienteSessao())!;
  const [relatorio, uos] = await Promise.all([
    sim ? relatorioSim(supabase, mes) : relatorioAbastecimento(supabase, mes, secretaria),
    supabase.from("veiculos_situacao").select("uo_nome").not("uo_nome", "is", null).limit(1000),
  ]);
  if (!relatorio || uos.error) throw new Error("Não foi possível gerar o relatório.");
  const secretarias = [...new Set(uos.data.map((u) => u.uo_nome!))].sort();
  const csv = `/relatorios/csv?${new URLSearchParams({ rel: sim ? "sim" : "abast", mes, ...(secretaria ? { secretaria } : {}) })}`;

  return (
    <>
      <Cabecalho titulo={relatorio.titulo} texto={relatorio.texto}>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link href={csv} className={LINK_NORMAL} prefetch={false}>
            CSV
          </Link>
          <Imprimir />
        </div>
      </Cabecalho>
      <Painel aria-label="Filtros" className="p-4 print:hidden">
        <form className="flex flex-wrap items-end gap-3" role="search">
          <Escolha rotulo="Relatório" name="rel" defaultValue={sim ? "sim" : "abast"}>
            <option value="abast">Relatório de abastecimento</option>
            <option value="sim">Arquivos SIM do mês</option>
          </Escolha>
          <Campo rotulo="Período" type="month" name="mes" defaultValue={`${mes.slice(0, 4)}-${mes.slice(4)}`} />
          {!sim && (
            <Escolha rotulo="Secretaria" name="secretaria" defaultValue={secretaria}>
              <option value="">Todas</option>
              {secretarias.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Escolha>
          )}
          <Botao type="submit" className="min-h-[42px]">
            Ver relatório
          </Botao>
        </form>
        <p className="mt-2 text-xs text-muted">PDF e Excel chegam com os relatórios completos (Etapa 9). Por ora: CSV, que abre no Excel, e impressão.</p>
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
