// Peças comuns das páginas do portal.
import Link from "next/link";
import type { Relatorio } from "@/lib/relatorios/dados";
import { LINK_NORMAL } from "@/ui/Cabecalho";
import { Imprimir } from "@/ui/Imprimir";

export function Tabela({ r, acao }: { r: Relatorio; acao?: (linha: number) => React.ReactNode }) {
  if (r.linhas.length === 0) return <p className="p-5 text-muted">Nada encontrado.</p>;
  const lado = (i: number) => (r.numericas.includes(i) ? "text-right tabular-nums" : undefined);
  return (
    <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={r.titulo}>
      <table className="tabela">
        <thead>
          <tr>
            {r.cabecalho.map((c, i) => (
              <th key={c} scope="col" className={lado(i)}>
                {c}
              </th>
            ))}
            {acao && (
              <th scope="col">
                <span className="sr-only">Ficha</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {r.linhas.map((l, i) => (
            <tr key={i}>
              {l.map((v, j) => (
                <td key={j} className={lado(j)}>
                  {v}
                </td>
              ))}
              {acao && <td>{acao(i)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Numeros({ itens }: { itens: [string, string | number][] }) {
  return (
    <dl className="grid gap-3 min-[600px]:grid-cols-4">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="salta rounded-[14px] border border-border bg-surface p-4">
          <dt className="text-xs text-muted">{rotulo}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Abas({ rotulo, itens, atual }: { rotulo: string; itens: [string, string, string][]; atual: string }) {
  return (
    <nav aria-label={rotulo} className="flex flex-wrap gap-2 print:hidden">
      {itens.map(([id, nome, href]) => (
        <Link key={id} href={href} aria-current={id === atual ? "true" : undefined} className={`${LINK_NORMAL} aria-[current=true]:bg-surface-2 aria-[current=true]:underline`}>
          {nome}
        </Link>
      ))}
    </nav>
  );
}

/** Formatos abertos da LAI (art. 8º, § 3º). <a> simples: é download. */
export function Baixar({ endereco }: { endereco: string }) {
  const junta = endereco.includes("?") ? "&" : "?";
  return (
    <section aria-label="Dados abertos" className="flex flex-wrap items-center gap-2 print:hidden">
      {(["csv", "ods", "json", "pdf"] as const).map((f) => (
        <a key={f} href={`${endereco}${junta}formato=${f}`} className={LINK_NORMAL}>
          Baixar {f.toUpperCase()}
        </a>
      ))}
      <Imprimir />
    </section>
  );
}
