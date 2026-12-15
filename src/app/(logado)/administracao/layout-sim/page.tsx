import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { CODIGOS, TABELAS_FROTA } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { LAYOUT_2026, MANUAL_2026 } from "@/lib/sim/layout-2026";
import { Cabecalho } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Layout do SIM · FROTTA" };

export default async function LayoutSim() {
  await exigirPapel("administrador");
  return (
    <>
      <Cabecalho titulo="Layout do SIM" texto="Versão do manual em uso. Quando o TCE publicar um manual novo, o layout muda no código, com teste byte a byte, e esta tela passa a mostrar a nova versão." />
      <Painel aria-labelledby="t-manual" className="grid gap-1 p-5">
        <h2 id="t-manual" className="text-lg">
          Manual em uso
        </h2>
        <p className="font-semibold">{MANUAL_2026.nome}</p>
        <p className="text-[13px] text-muted">{MANUAL_2026.portaria}</p>
        <p className="text-[13px] text-muted">
          Tabelas de frota 989 a 995. Exercício {LAYOUT_2026.exercicio}. Conferido em {br(MANUAL_2026.conferidoEm)}.
        </p>
      </Painel>
      <Painel aria-label="Tabelas deste layout">
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela das tabelas do layout">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Tabela</th>
                <th scope="col">Arquivo</th>
                <th scope="col">Campos</th>
                <th scope="col">Quando envia</th>
              </tr>
            </thead>
            <tbody>
              {CODIGOS.map((c) => {
                const t = LAYOUT_2026.tabelas[c];
                return (
                  <tr key={c}>
                    <td className="tabular-nums">{c}</td>
                    <td>
                      {t.nome}
                      <br />
                      <span className="text-xs text-muted">Prefixo {t.prefixo}</span>
                    </td>
                    <td className="tabular-nums">{t.campos.length}</td>
                    <td>{TABELAS_FROTA[c].conteudo}, até o dia 30 do mês seguinte</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Painel>
    </>
  );
}
