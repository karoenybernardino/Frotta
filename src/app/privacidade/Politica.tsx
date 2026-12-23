import { empresa, empresaCompleta, pendencias, secoes, type Entidade } from "@/lib/privacidade/politica";
import { LinkAcessibilidade } from "@/ui/Acessibilidade";
import { Painel } from "@/ui/Painel";
import { SeletorTema } from "@/ui/SeletorTema";

export function Politica({ entidade }: { entidade?: Entidade | null }) {
  const e = empresa();
  // Sem entidade é a versão geral: rascunho só enquanto faltam os dados da empresa.
  const rascunho = entidade ? pendencias(e, entidade).length > 0 : !empresaCompleta(e);
  return (
    <main className="mx-auto grid max-w-[860px] gap-5 px-4 py-8">
      {rascunho && (
        <p role="note" className="rounded-[10px] border border-border-forte bg-surface-2 p-3 font-semibold">
          Rascunho, ainda não vigente.
        </p>
      )}
      <h1 className="text-[28px] leading-9">Política de privacidade do FROTTA</h1>
      {!entidade && <p>Esta é a versão geral. A de cada Prefeitura ou Câmara traz o nome e o encarregado dela.</p>}
      {secoes(e, entidade).map((s) => (
        <Painel key={s.titulo} className="grid gap-3 p-5">
          <h2 className="text-lg">{s.titulo}</h2>
          {s.titulo === "Seus direitos" && s.paragrafos?.map((p) => <p key={p}>{p}</p>)}
          {s.lista && (
            <ul className="grid list-disc gap-1 pl-5">
              {s.lista.map((i) => (
                <li key={i} className="break-words">
                  {i}
                </li>
              ))}
            </ul>
          )}
          {s.tabela && (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={s.titulo}>
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr>
                    {s.tabela.colunas.map((c) => (
                      <th key={c} scope="col" className="border-b border-border-forte p-2">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.tabela.linhas.map((l) => (
                    <tr key={l.join()}>
                      {l.map((c, i) => (
                        <td key={i} className="border-b border-border p-2 align-top">
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {s.titulo !== "Seus direitos" && s.paragrafos?.map((p) => <p key={p}>{p}</p>)}
        </Painel>
      ))}
      <LinkAcessibilidade cnpj={entidade?.cnpj} />
      <div className="print:hidden">
        <SeletorTema />
      </div>
    </main>
  );
}
