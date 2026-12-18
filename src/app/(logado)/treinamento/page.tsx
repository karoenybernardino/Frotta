import type { Metadata } from "next";
import { exigirSessao } from "@/lib/acesso/sessao";
import { trilhasDe } from "@/lib/treinamento/trilhas";
import { Cabecalho } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Treinamento · FROTTA" };

export default async function Treinamento() {
  const pessoa = await exigirSessao();
  const trilhas = trilhasDe(pessoa.papeis);

  return (
    <>
      <Cabecalho titulo="Treinamento" texto="Perguntas e respostas de como fazer cada tarefa do seu perfil." />
      {trilhas.length === 0 && <p className="text-muted">Nenhuma pergunta para o seu perfil.</p>}
      {trilhas.map((t) => (
        <Painel key={t.id} aria-labelledby={`p-${t.id}`}>
          <h2 id={`p-${t.id}`} className="border-b border-border p-4 text-lg">
            {t.perfil}
          </h2>
          {t.modulos.map((m) => (
            <section key={m.id} aria-label={m.titulo} className="divide-y divide-border">
              {m.licoes.map((l) => (
                <details key={l.id} className="group p-4">
                  <summary className="cursor-pointer font-semibold">{l.titulo}</summary>
                  <ol className="mt-3 grid list-decimal gap-1 pl-5">
                    {l.passos.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ol>
                </details>
              ))}
            </section>
          ))}
        </Painel>
      ))}
    </>
  );
}
