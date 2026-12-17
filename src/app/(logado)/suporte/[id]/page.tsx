import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { decidirAcesso } from "@/lib/suporte/acoes";
import { HORAS_ACESSO, TEMAS, URGENCIAS, protocoloChamado } from "@/lib/suporte/suporte";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Conversa } from "@/ui/Conversa";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Chamado · FROTTA" };

export default async function Chamado({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirSessao();
  const { id } = await params;
  if (pessoa.tabela === "equipe" || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = (await clienteSessao())!;
  const [{ data: c }, mensagens, pedidos] = await Promise.all([
    supabase.from("chamados").select("id, numero, assunto, tema, urgencia, situacao, solucao, aberto_por").eq("id", id).maybeSingle(),
    supabase.from("chamado_mensagens").select("id, da_equipe, texto, criado_em").eq("chamado_id", id).order("criado_em"),
    supabase.from("pedidos_acesso").select("id, motivo, horas").eq("chamado_id", id).eq("situacao", "pendente"),
  ]);
  if (!c) notFound();
  if (mensagens.error || pedidos.error) throw new Error("Não foi possível carregar o chamado.");

  return (
    <>
      <Cabecalho titulo={`${protocoloChamado(c.numero)}: ${c.assunto}`} texto={`${TEMAS[c.tema as keyof typeof TEMAS]}. Urgência: ${URGENCIAS[c.urgencia as keyof typeof URGENCIAS]}.`}>
        <Link href="/suporte" className={LINK_NORMAL}>
          Voltar ao suporte
        </Link>
      </Cabecalho>
      {pedidos.data.map((p) => (
        <Painel key={p.id} aria-labelledby={`t-${p.id}`} className="grid gap-3 p-5">
          <h2 id={`t-${p.id}`} className="text-lg">
            A equipe pede acesso ao ambiente
          </h2>
          <p className="text-[13px]">
            Motivo: {p.motivo}. Por {HORAS_ACESSO[String(p.horas) as keyof typeof HORAS_ACESSO]}. Nada abre sem a sua autorização, e tudo fica registrado.
          </p>
          {pessoa.papeis.includes("administrador") ? (
            <div className="flex flex-wrap gap-3">
              {(["autorizar", "recusar"] as const).map((decisao) => (
                <Formulario key={decisao} acao={decidirAcesso} botao={decisao === "autorizar" ? "Autorizar" : "Recusar"} variante={decisao === "autorizar" ? "destaque" : "normal"}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="decisao" value={decisao} />
                </Formulario>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">Só o administrador da entidade responde.</p>
          )}
        </Painel>
      ))}
      <Conversa chamado={c} mensagens={mensagens.data} podeEncerrar={c.aberto_por === pessoa.id} />
    </>
  );
}
