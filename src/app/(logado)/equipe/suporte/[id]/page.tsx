import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { um } from "@/lib/frota/comum";
import { cancelarPedidoAcesso, pedirAcesso } from "@/lib/suporte/acoes";
import { HORAS_ACESSO, TEMAS, URGENCIAS, protocoloChamado } from "@/lib/suporte/suporte";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Conversa } from "@/ui/Conversa";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Chamado · FROTTA" };

export default async function ChamadoEquipe({ params }: { params: Promise<{ id: string }> }) {
  await exigirEquipe("responder");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = (await clienteSessao())!;
  const [{ data: c }, mensagens, pedidos] = await Promise.all([
    supabase.from("chamados").select("id, numero, assunto, tema, urgencia, situacao, solucao, entidades(nome)").eq("id", id).maybeSingle(),
    supabase.from("chamado_mensagens").select("id, da_equipe, texto, criado_em").eq("chamado_id", id).order("criado_em"),
    supabase.from("pedidos_acesso").select("id, motivo, horas, situacao").eq("chamado_id", id).order("criado_em", { ascending: false }),
  ]);
  if (!c) notFound();
  if (mensagens.error || pedidos.error) throw new Error("Não foi possível carregar o chamado.");
  const pendente = pedidos.data.find((p) => p.situacao === "pendente");

  return (
    <>
      <Cabecalho
        titulo={`${protocoloChamado(c.numero)}: ${c.assunto}`}
        texto={`${um(c.entidades as { nome: string } | { nome: string }[] | null)?.nome}. ${TEMAS[c.tema as keyof typeof TEMAS]}. Urgência: ${URGENCIAS[c.urgencia as keyof typeof URGENCIAS]}.`}
      >
        <Link href="/equipe/suporte" className={LINK_NORMAL}>
          Voltar aos chamados
        </Link>
      </Cabecalho>
      <Conversa chamado={c} mensagens={mensagens.data} podeEncerrar />
      {c.situacao !== "encerrado" && (
        <Painel aria-labelledby="t-acesso" className="grid gap-4 p-5">
          <h2 id="t-acesso" className="text-lg">
            Pedir acesso ao ambiente
          </h2>
          <p className="text-[13px] text-muted">Nada abre agora. A pessoa responsável no cliente precisa autorizar, e tudo fica registrado.</p>
          {pendente ? (
            <>
              <p className="text-[13px]">
                Pedido esperando resposta: {pendente.motivo}, por {HORAS_ACESSO[String(pendente.horas) as keyof typeof HORAS_ACESSO]}.
              </p>
              <Formulario acao={cancelarPedidoAcesso} botao="Cancelar pedido" variante="normal">
                <input type="hidden" name="id" value={pendente.id} />
              </Formulario>
            </>
          ) : (
            <Formulario acao={pedirAcesso} botao="Pedir autorização" variante="normal">
              <input type="hidden" name="chamado" value={c.id} />
              <div className="grid gap-4 min-[700px]:grid-cols-2">
                <Campo rotulo="Por que precisa entrar" name="motivo" required minLength={3} maxLength={300} />
                <Escolha rotulo="Por quanto tempo" name="horas" required>
                  {Object.entries(HORAS_ACESSO).map(([k, r]) => (
                    <option key={k} value={k}>
                      {r}
                    </option>
                  ))}
                </Escolha>
              </div>
            </Formulario>
          )}
        </Painel>
      )}
    </>
  );
}
