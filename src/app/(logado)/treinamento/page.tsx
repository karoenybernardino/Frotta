import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { clienteSessao } from "@/lib/supabase/servidor";
import { achar, licoesDe, trilhasDe } from "@/lib/treinamento/trilhas";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Treinamento · FROTTA" };

export default async function Treinamento() {
  const pessoa = await exigirSessao();
  if (pessoa.tabela !== "usuarios") throw new Error("Área só para quem usa o sistema.");
  const supabase = (await clienteSessao())!;
  const [licoes, certificados] = await Promise.all([
    supabase.from("licoes_concluidas").select("trilha, licao").eq("usuario_id", pessoa.id),
    supabase.from("certificados_treinamento").select("id, usuario_id, trilha, codigo, emitido_em, usuarios(nome)").order("emitido_em", { ascending: false }).limit(200),
  ]);
  if (licoes.error || certificados.error) throw new Error("Não foi possível carregar o treinamento.");
  const feitas = new Set(licoes.data.map((l) => `${l.trilha}/${l.licao}`));
  const meus = new Map(certificados.data.filter((c) => c.usuario_id === pessoa.id).map((c) => [c.trilha, c.codigo]));
  const todos = certificados.data.filter((c) => c.usuario_id !== pessoa.id);
  const ve = pessoa.papeis.some((p) => p === "gestor_geral" || p === "controle_interno" || p === "administrador");

  return (
    <>
      <Cabecalho titulo="Treinamento" texto="Uma trilha curta para o seu perfil. Terminando todas as lições, você emite o certificado." />
      <Painel aria-labelledby="t-trilhas">
        <h2 id="t-trilhas" className="border-b border-border p-4 text-lg">
          Minhas trilhas
        </h2>
        {trilhasDe(pessoa.papeis).length === 0 ? (
          <p className="p-5 text-muted">Nenhuma trilha para o seu perfil.</p>
        ) : (
          <ul className="divide-y divide-border">
            {trilhasDe(pessoa.papeis).map((t) => {
              const todas = licoesDe(t);
              const n = todas.filter((l) => feitas.has(`${t.id}/${l.id}`)).length;
              const codigo = meus.get(t.id);
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="grid gap-1">
                    <span className="font-semibold">{t.perfil}</span>
                    <span className="text-sm text-muted">
                      {n} de {todas.length} lições
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {codigo ? <Situacao nivel="ok" texto={`Certificado ${codigo}`} /> : <Situacao nivel={n === todas.length ? "aviso" : "neutro"} texto={n === todas.length ? "Falta emitir o certificado" : "Em andamento"} />}
                    <Link href={`/treinamento/${t.id}`} className={codigo || n === todas.length ? LINK_NORMAL : LINK_PRINCIPAL}>
                      {codigo ? "Ver certificado" : n === 0 ? "Começar" : "Continuar"}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Painel>
      {ve && (
        <Painel aria-labelledby="t-quem">
          <h2 id="t-quem" className="border-b border-border p-4 text-lg">
            Quem concluiu
          </h2>
          {todos.length === 0 ? (
            <p className="p-5 text-muted">Ninguém além de você emitiu certificado ainda.</p>
          ) : (
            <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de certificados">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Pessoa</th>
                    <th scope="col">Trilha</th>
                    <th scope="col">Código</th>
                    <th scope="col">Emitido</th>
                  </tr>
                </thead>
                <tbody>
                  {todos.map((c) => (
                    <tr key={c.id}>
                      <td>{(c.usuarios as unknown as { nome: string } | null)?.nome ?? "-"}</td>
                      <td>{achar(c.trilha)?.perfil}</td>
                      <td className="tabular-nums">{c.codigo}</td>
                      <td className="tabular-nums">{dataHora(c.emitido_em)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Painel>
      )}
    </>
  );
}
