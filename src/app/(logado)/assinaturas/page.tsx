import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { assinarSelecionados, cancelarAssinatura, pedirAssinatura, recusarAssinatura } from "@/lib/assinatura/acoes";
import { MAX_LOTE, SITUACOES } from "@/lib/assinatura/assinatura";
import { hoje } from "@/lib/entidade/regras";
import { br, um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { CampoSenha } from "@/ui/CampoSenha";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Assinaturas · FROTTA" };

type Doc = { titulo: string; protocolo: string; versao: number; codigo: string };
const doc = (x: unknown) => um(x as Doc | Doc[] | null);

export default async function Assinaturas() {
  const pessoa = await exigirSessao();
  const supabase = (await clienteSessao())!;
  const colunas = "id, documento_id, situacao, prazo, recado, cargo, assinada_em, recusa_motivo, criado_em, assinante_id, pedida_por, documentos(titulo, protocolo, versao, codigo), assinante:usuarios!assinaturas_assinante_id_entidade_id_fkey(nome), pedinte:usuarios!assinaturas_pedida_por_entidade_id_fkey(nome)";
  const [pendentes, pedidas, documentos, pessoas] = await Promise.all([
    supabase.from("assinaturas").select(colunas).eq("assinante_id", pessoa.id).eq("situacao", "pendente").order("criado_em"),
    supabase.from("assinaturas").select(colunas).eq("pedida_por", pessoa.id).order("criado_em", { ascending: false }).limit(50),
    supabase.from("documentos").select("id, titulo, protocolo, versao").not("caminho", "is", null).is("cancelado_em", null).order("criado_em", { ascending: false }).limit(50),
    supabase.from("usuarios").select("id, nome").eq("ativo", true).order("nome"),
  ]);
  if (pendentes.error || pedidas.error || documentos.error || pessoas.error) throw new Error("Não foi possível carregar as assinaturas.");
  const nome = (x: unknown) => um(x as { nome: string } | { nome: string }[] | null)?.nome ?? "";

  return (
    <>
      <Cabecalho titulo="Assinaturas" texto="Leia o documento antes de assinar. A assinatura registra nome, cargo, data, hora, IP e um código de conferência.">
        <Link href="/caixa" className={LINK_NORMAL}>
          Caixa de entrada
        </Link>
      </Cabecalho>

      <Painel aria-labelledby="t-assinar" className="grid gap-4 p-5">
        <h2 id="t-assinar" className="text-lg">
          Para assinar
        </h2>
        {pendentes.data.length === 0 ? (
          <p className="text-muted">Nada por aqui.</p>
        ) : (
          <>
            <Formulario acao={assinarSelecionados} botao="Assinar selecionados" variante="destaque">
              <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Documentos para assinar">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">Escolher</th>
                      <th scope="col">Documento</th>
                      <th scope="col">Pedido por</th>
                      <th scope="col">Prazo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendentes.data.map((a) => {
                      const d = doc(a.documentos);
                      return (
                        <tr key={a.id}>
                          <td>
                            <input type="checkbox" name="ids" value={a.id} aria-label={`Assinar ${d?.titulo}`} />
                          </td>
                          <td>
                            <a href={`/documentos/${a.documento_id}`} target="_blank" className="underline">
                              {d?.titulo}
                            </a>
                            <span className="block text-xs text-muted">
                              {d?.protocolo}, versão {d?.versao}
                              {a.recado ? `. ${a.recado}` : ""}
                            </span>
                          </td>
                          <td>{nome(a.pedinte)}</td>
                          <td className="tabular-nums">{a.prazo ? br(a.prazo) : "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-4 min-[700px]:grid-cols-2">
                <Campo rotulo="Seu cargo" name="cargo" required maxLength={80} />
                <CampoSenha rotulo="Sua senha do FROTTA" name="senha" required autoComplete="current-password" />
              </div>
              <p className="text-xs text-muted">Até {MAX_LOTE} por vez. Documento assinado não muda: se houver erro, envie uma versão nova.</p>
            </Formulario>
            {pendentes.data.map((a) => (
              <Formulario key={a.id} acao={recusarAssinatura} botao={`Recusar ${doc(a.documentos)?.protocolo}`} variante="normal">
                <input type="hidden" name="id" value={a.id} />
                <Campo rotulo={`Motivo da recusa de ${doc(a.documentos)?.titulo}`} name="motivo" required minLength={10} maxLength={300} />
              </Formulario>
            ))}
          </>
        )}
      </Painel>

      <Painel aria-labelledby="t-pedir" className="grid gap-4 p-5">
        <h2 id="t-pedir" className="text-lg">
          Pedir assinatura
        </h2>
        <Formulario acao={pedirAssinatura} botao="Enviar para assinatura" variante="normal" limpar>
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Escolha rotulo="Documento" name="documento" required dica="Documentos já emitidos no timbrado, nas fichas de cada cadastro.">
              <option value="">Escolha</option>
              {documentos.data.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.titulo}, {d.protocolo} v{d.versao}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Assinar até (opcional)" name="prazo" type="date" min={hoje()} />
          </div>
          <fieldset className="grid gap-2">
            <legend className="text-xs font-semibold">Quem assina</legend>
            <div className="flex flex-wrap gap-4">
              {pessoas.data.map((u) => (
                <label key={u.id} className="inline-flex items-center gap-2 text-[13px]">
                  <input type="checkbox" name="assinantes" value={u.id} />
                  {u.nome}
                </label>
              ))}
            </div>
          </fieldset>
          <Campo rotulo="Recado (opcional)" name="recado" maxLength={300} />
        </Formulario>
      </Painel>

      <Painel aria-labelledby="t-pedidas">
        <h2 id="t-pedidas" className="border-b border-border p-4 text-lg">
          Pedidas por mim
        </h2>
        {pedidas.data.length === 0 ? (
          <p className="p-5 text-muted">Nada por aqui.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Assinaturas que pedi">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Documento</th>
                  <th scope="col">Quem assina</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Quando</th>
                  <th scope="col">Cancelar</th>
                </tr>
              </thead>
              <tbody>
                {pedidas.data.map((a) => {
                  const [nivel, rotulo] = SITUACOES[a.situacao as keyof typeof SITUACOES];
                  return (
                    <tr key={a.id}>
                      <td>
                        {doc(a.documentos)?.titulo}
                        <span className="block text-xs text-muted">código {doc(a.documentos)?.codigo}</span>
                      </td>
                      <td>
                        {nome(a.assinante)}
                        {a.cargo ? `, ${a.cargo}` : ""}
                      </td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                        {a.recusa_motivo && <span className="block text-xs text-muted">{a.recusa_motivo}</span>}
                      </td>
                      <td className="tabular-nums">{a.assinada_em ? dataHora(a.assinada_em) : a.prazo ? `até ${br(a.prazo)}` : "-"}</td>
                      <td>
                        {a.situacao === "pendente" ? (
                          <Formulario acao={cancelarAssinatura} botao="Cancelar" variante="normal">
                            <input type="hidden" name="id" value={a.id} />
                          </Formulario>
                        ) : (
                          "-"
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
