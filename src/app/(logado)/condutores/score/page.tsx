import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { somarDias } from "@/lib/alertas/alertas";
import { dataHora } from "@/lib/auditoria/auditoria";
import { responderRevisaoScore } from "@/lib/transparencia/acoes";
import { hoje } from "@/lib/entidade/regras";
import { CRITERIOS, nivel, nota, perda, type LinhaScore } from "@/lib/score/score";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Exportar } from "@/ui/Exportar";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Score de motoristas · FROTTA" };

export default async function Score() {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "responsavel_transporte");
  const responde = pessoa.papeis.some((x) => x === "gestor_geral" || x === "controle_interno");
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const [notas, revisoes] = await Promise.all([
    supabase.rpc("score_motoristas", { p_de: somarDias(dia, -90), p_ate: dia }),
    supabase.from("revisoes_score").select("id, condutor_id, motivo, pedida_em").is("respondida_em", null).order("pedida_em").limit(50),
  ]);
  const { data, error } = notas;
  if (error || revisoes.error) throw new Error("Não foi possível carregar o score.");
  const linhas = (data as LinhaScore[]).sort((a, b) => nota(b) - nota(a) || a.nome.localeCompare(b.nome));

  return (
    <>
      <Cabecalho titulo="Score de motoristas" texto="Nota de 0 a 100 feita só com dados do sistema. Os critérios são os mesmos para todos e o motorista também vê a própria nota.">
        <Exportar consulta="rel=score" />
      </Cabecalho>
      <Tabela
        titulo="Motoristas, últimos 90 dias"
        colunas={["Motorista", "Secretaria", "Score", "Nível", "Detalhe"]}
        vazio="Nenhum motorista ativo."
        linhas={linhas.map((l) => {
          const n = nota(l);
          return {
            id: l.condutor_id,
            celulas: [
              l.nome,
              l.secretaria,
              n,
              <Situacao key="s" nivel={nivel(n).nivel} texto={nivel(n).texto} />,
              <details key="d">
                <summary className="cursor-pointer underline" aria-label={`Ver detalhe de ${l.nome}`}>
                  Ver detalhe
                </summary>
                <ul>
                  {CRITERIOS.map((c) => (
                    <li key={c.chave}>
                      {c.nome}: {l[c.chave]}, menos {perda(l, c)}
                    </li>
                  ))}
                </ul>
              </details>,
            ],
          };
        })}
      />
      {responde && revisoes.data.length > 0 && (
        <Painel aria-labelledby="t-revisoes" className="grid gap-3 p-5">
          <h2 id="t-revisoes" className="text-lg">
            Pedidos de revisão da nota
          </h2>
          {revisoes.data.map((r) => (
            <div key={r.id} className="grid gap-2 border-t border-border pt-3">
              <p className="break-words">
                <b>{linhas.find((l) => l.condutor_id === r.condutor_id)?.nome ?? "Motorista inativo"}</b>, {dataHora(r.pedida_em)}: {r.motivo}
              </p>
              <Formulario acao={responderRevisaoScore} botao="Responder" variante="normal">
                <input type="hidden" name="id" value={r.id} />
                <Campo rotulo="Resposta e justificativa" name="resposta" required minLength={15} maxLength={1000} />
              </Formulario>
            </div>
          ))}
        </Painel>
      )}
      <Painel aria-labelledby="t-nota" className="grid gap-2 p-5">
        <h2 id="t-nota" className="text-lg">
          Como a nota é feita
        </h2>
        <p>Começa em 100. Cada ocorrência tira pontos conforme o peso. Serve para orientar e treinar, não para punir.</p>
        <ul>
          {CRITERIOS.map((c) => (
            <li key={c.chave}>
              <b>{c.nome}</b>: {c.peso} por ocorrência, até {c.teto} pontos.
            </li>
          ))}
        </ul>
      </Painel>
    </>
  );
}
