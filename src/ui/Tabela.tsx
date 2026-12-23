import type { ReactNode } from "react";
import { Painel } from "./Painel";

// Painel com título e a tabela dos quadros; sem linhas, mostra a frase de vazio.
export function Tabela({ titulo, colunas, linhas, vazio }: { titulo: string; colunas: string[]; linhas: { id: string; celulas: ReactNode[] }[]; vazio: string }) {
  const rotulo = `t-${titulo.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <Painel aria-labelledby={rotulo}>
      <h2 id={rotulo} className="border-b border-border p-4 text-lg">
        {titulo}
      </h2>
      {linhas.length === 0 ? (
        <p className="p-5 text-muted">{vazio}</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={`Tabela: ${titulo}`}>
          <table className="tabela">
            <thead>
              <tr>
                {colunas.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.id}>
                  {l.celulas.map((c, i) => (
                    <td key={colunas[i]} className="tabular-nums">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Painel>
  );
}
