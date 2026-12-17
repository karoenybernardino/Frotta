import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { clienteSessao } from "@/lib/supabase/servidor";
import { concluirLicao, pedirCertificado } from "@/lib/treinamento/acoes";
import { achar, licoesDe, trilhasDe } from "@/lib/treinamento/trilhas";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Trilha de treinamento · FROTTA" };

export default async function Trilha({ params }: { params: Promise<{ trilha: string }> }) {
  const { trilha } = await params;
  const pessoa = await exigirSessao();
  const t = achar(trilha);
  if (pessoa.tabela !== "usuarios" || !t || !trilhasDe(pessoa.papeis).some((x) => x.id === t.id)) notFound();
  const supabase = (await clienteSessao())!;
  const [licoes, cert, entidade] = await Promise.all([
    supabase.from("licoes_concluidas").select("licao").eq("usuario_id", pessoa.id).eq("trilha", t.id),
    supabase.from("certificados_treinamento").select("codigo, emitido_em").eq("usuario_id", pessoa.id).eq("trilha", t.id).maybeSingle(),
    supabase.from("entidades").select("nome").eq("id", pessoa.entidadeId!).maybeSingle(),
  ]);
  if (licoes.error || cert.error) throw new Error("Não foi possível carregar a trilha.");
  const feitas = new Set(licoes.data.map((l) => l.licao));
  const todas = licoesDe(t);
  const completo = todas.every((l) => feitas.has(l.id));

  return (
    <>
      <Cabecalho titulo={t.perfil} texto={`${todas.filter((l) => feitas.has(l.id)).length} de ${todas.length} lições feitas.`}>
        <Link href="/treinamento" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      {t.modulos.map((m) => (
        <Painel key={m.id} aria-labelledby={`m-${m.id}`}>
          <h2 id={`m-${m.id}`} className="border-b border-border p-4 text-lg">
            {m.titulo}
          </h2>
          <ul className="divide-y divide-border">
            {m.licoes.map((l) => (
              <li key={l.id} className="grid gap-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{l.titulo}</h3>
                  {feitas.has(l.id) && <Situacao nivel="ok" texto="Concluída" />}
                </div>
                <ol className="grid list-decimal gap-1 pl-5">
                  {l.passos.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ol>
                {!feitas.has(l.id) && (
                  <Formulario acao={concluirLicao} botao="Concluir lição" variante="principal">
                    <input type="hidden" name="trilha" value={t.id} />
                    <input type="hidden" name="licao" value={l.id} />
                  </Formulario>
                )}
              </li>
            ))}
          </ul>
        </Painel>
      ))}
      {completo && !cert.data && (
        <Painel aria-labelledby="t-cert" className="grid gap-3 p-5">
          <h2 id="t-cert" className="text-lg">
            Certificado
          </h2>
          <Formulario acao={pedirCertificado} botao="Emitir certificado" variante="destaque">
            <input type="hidden" name="trilha" value={t.id} />
            <p>Todas as lições estão feitas.</p>
          </Formulario>
        </Painel>
      )}
      {cert.data && (
        <Painel aria-labelledby="t-cert" className="grid gap-2 border-2 p-8 text-center">
          <p className="text-muted">{entidade.data?.nome}</p>
          <h2 id="t-cert" className="text-2xl">
            Certificado de treinamento
          </h2>
          <p>
            {pessoa.nome} concluiu a trilha do perfil {t.perfil}.
          </p>
          <p className="text-sm text-muted">
            Código {cert.data.codigo}, emitido em {dataHora(cert.data.emitido_em)}.
          </p>
        </Painel>
      )}
    </>
  );
}
