import type { Metadata } from "next";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { convidarPessoa, mudarSituacaoPessoa, redefinirPessoa, salvarPapel } from "@/lib/equipe/acoes";
import { PAPEIS_EQUIPE, PERMISSOES, pode, veClientes, type PapelEquipe } from "@/lib/equipe/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Nossa equipe · FROTTA" };

const OPCOES = Object.entries(PAPEIS_EQUIPE).map(([v, r]) => (
  <option key={v} value={v}>
    {r}
  </option>
));

function MarcaClientes({ marcado }: { marcado?: boolean }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-[13px]">
      <input type="checkbox" name="ve_clientes" defaultChecked={marcado} className="size-4" />
      Pode ver dados de clientes
    </label>
  );
}

export default async function Pessoas() {
  const eu = await exigirEquipe();
  const gerencia = pode(eu.papelEquipe, "equipe");
  const supabase = (await clienteSessao())!;
  const [pessoas, situacoes] = await Promise.all([
    supabase.from("equipe").select("usuario_id, nome, codigo_acesso, papel, ve_clientes, ativo").order("nome"),
    supabase.rpc("situacao_equipe"),
  ]);
  if (pessoas.error || situacoes.error) throw new Error("Não foi possível carregar a equipe.");
  const situacao = new Map(
    (situacoes.data as { usuario_id: string; com_fator: boolean; ultimo_acesso: string | null }[]).map((s) => [s.usuario_id, s]),
  );

  return (
    <>
      <Cabecalho titulo="Nossa equipe" texto="Quem da FROTTA entra aqui e o que cada papel pode fazer. Segundo fator obrigatório para todos." />
      <Painel aria-label="Pessoas">
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de pessoas">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Código de acesso</th>
                <th scope="col">Papel</th>
                <th scope="col">Vê dados de clientes</th>
                <th scope="col">Último acesso</th>
                <th scope="col">Segundo fator</th>
                <th scope="col">Situação</th>
                {gerencia && <th scope="col">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {pessoas.data.map((p) => {
                const s = situacao.get(p.usuario_id);
                return (
                  <tr key={p.usuario_id}>
                    <td className="font-medium">{p.nome}</td>
                    <td className="tabular-nums whitespace-nowrap">{p.codigo_acesso}</td>
                    <td>{PAPEIS_EQUIPE[p.papel as PapelEquipe]}</td>
                    <td>{veClientes(p.papel as PapelEquipe, p.ve_clientes) ? "Sim" : "Não"}</td>
                    <td className="tabular-nums whitespace-nowrap">{s?.ultimo_acesso ? dataHora(s.ultimo_acesso) : "Nunca entrou"}</td>
                    <td>{s?.com_fator ? "Ligado" : "Não ligado"}</td>
                    <td>{p.ativo ? "Ativo" : "Bloqueado"}</td>
                    {gerencia && (
                      <td>
                        {p.usuario_id === eu.id ? (
                          <span className="text-xs text-muted">Seu cadastro</span>
                        ) : (
                          <details>
                            <summary className="min-h-6 cursor-pointer underline underline-offset-4">Alterar {p.nome}</summary>
                            <div className="grid w-64 gap-4 py-3">
                              <Formulario acao={salvarPapel} botao="Salvar papel e acesso" variante="normal">
                                <input type="hidden" name="id" value={p.usuario_id} />
                                <Escolha rotulo="Papel" name="papel" defaultValue={p.papel} key={p.papel}>
                                  {OPCOES}
                                </Escolha>
                                <MarcaClientes marcado={p.ve_clientes} key={String(p.ve_clientes)} />
                              </Formulario>
                              <Formulario acao={redefinirPessoa} botao="Gerar senha provisória" variante="normal">
                                <input type="hidden" name="id" value={p.usuario_id} />
                                <label className="flex min-h-11 items-center gap-2 text-[13px]">
                                  <input type="checkbox" name="zerarFator" className="size-4" />
                                  Apagar o segundo fator
                                </label>
                              </Formulario>
                              <Formulario acao={mudarSituacaoPessoa} botao={p.ativo ? "Bloquear" : "Desbloquear"} variante="normal">
                                <input type="hidden" name="id" value={p.usuario_id} />
                                <input type="hidden" name="ativo" value={p.ativo ? "nao" : "sim"} />
                              </Formulario>
                            </div>
                          </details>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Painel>

      <div className="grid items-start gap-4 min-[900px]:grid-cols-[2fr_1fr]">
        <Painel aria-labelledby="t-papeis">
          <h2 id="t-papeis" className="px-5 pt-4 text-lg">O que cada papel pode</h2>
          <p className="px-5 pt-1 text-[13px] text-muted">
            Ver dados de clientes não vem do papel: marque pessoa a pessoa. O administrador sempre vê, e o dado do cliente ainda exige a autorização dele.
          </p>
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de permissões">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Ação</th>
                  {Object.values(PAPEIS_EQUIPE).map((r) => (
                    <th key={r} scope="col">
                      {r}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSOES.map(([acao, nome]) => (
                  <tr key={acao}>
                    <td>{nome}</td>
                    {(Object.keys(PAPEIS_EQUIPE) as PapelEquipe[]).map((p) => (
                      <td key={p} className={pode(p, acao) ? "font-semibold text-sucesso" : "text-muted"}>
                        {pode(p, acao) ? "Sim" : "Não"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Painel>
        {gerencia && (
          <Painel aria-labelledby="t-incluir" className="grid gap-4 p-5">
            <h2 id="t-incluir" className="text-lg">Incluir pessoa</h2>
            <Formulario acao={convidarPessoa} botao="Incluir na equipe" limpar>
              <Campo rotulo="Nome" name="nome" required maxLength={200} />
              <Escolha rotulo="Papel" name="papel" defaultValue="suporte">
                {OPCOES}
              </Escolha>
              <MarcaClientes />
            </Formulario>
          </Painel>
        )}
      </div>
    </>
  );
}
