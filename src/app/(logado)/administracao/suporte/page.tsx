import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { autorizarSuporte, encerrarSuporte } from "@/lib/equipe/acoes";
import { PRAZOS_SUPORTE } from "@/lib/equipe/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Autorização de suporte · FROTTA" };

function situacaoDe({ expira_em, encerrada_em }: { expira_em: string; encerrada_em: string | null }) {
  if (encerrada_em) return `Encerrada em ${dataHora(encerrada_em)}`;
  return new Date(expira_em) > new Date() ? "Valendo" : "Vencida";
}

export default async function Suporte() {
  const pessoa = await exigirPapel("administrador", "controle_interno");
  const administrador = pessoa.papeis.includes("administrador");
  const supabase = (await clienteSessao())!;
  const [autorizacoes, usuarios] = await Promise.all([
    supabase.from("autorizacoes_suporte").select("id, motivo, criado_em, expira_em, encerrada_em, autorizado_por").order("criado_em", { ascending: false }).limit(20),
    supabase.from("usuarios").select("id, nome"),
  ]);
  if (autorizacoes.error || usuarios.error) throw new Error("Não foi possível carregar as autorizações.");
  const nomes = new Map(usuarios.data.map((u) => [u.id, u.nome]));

  return (
    <>
      <Cabecalho titulo="Autorização de suporte" texto="A equipe FROTTA só vê os dados da sua entidade enquanto vale uma autorização sua." />
      {administrador && (
        <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
          <h2 id="t-nova" className="text-lg">Autorizar o acesso</h2>
          <p className="text-[13px] text-muted">
            A equipe passa a ler usuários, unidades e a trilha de auditoria. Não altera nada, não vê CPF, e cada consulta fica registrada.
          </p>
          <Formulario acao={autorizarSuporte} botao="Autorizar" limpar>
            <div className="grid gap-3 min-[700px]:grid-cols-[2fr_1fr]">
              <Campo rotulo="Por que a equipe precisa entrar" name="motivo" required maxLength={300} />
              <Escolha rotulo="Por quanto tempo" name="horas" defaultValue="1">
                {Object.entries(PRAZOS_SUPORTE).map(([v, r]) => (
                  <option key={v} value={v}>
                    {r}
                  </option>
                ))}
              </Escolha>
            </div>
          </Formulario>
        </Painel>
      )}
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="px-5 pt-4 text-lg">Últimas autorizações</h2>
        {autorizacoes.data.length === 0 ? (
          <p className="px-5 py-8 text-center text-muted">Nenhuma autorização até agora.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de autorizações">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Dada em</th>
                  <th scope="col">Quem autorizou</th>
                  <th scope="col">Motivo</th>
                  <th scope="col">Vale até</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {autorizacoes.data.map((a) => {
                  const situacao = situacaoDe(a);
                  return (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap tabular-nums">{dataHora(a.criado_em)}</td>
                      <td>{nomes.get(a.autorizado_por) ?? "—"}</td>
                      <td>{a.motivo}</td>
                      <td className="whitespace-nowrap tabular-nums">{dataHora(a.expira_em)}</td>
                      <td>
                        {situacao}
                        {administrador && situacao === "Valendo" && (
                          <Formulario acao={encerrarSuporte} botao="Encerrar acesso" variante="normal">
                            <input type="hidden" name="id" value={a.id} />
                          </Formulario>
                        )}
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
