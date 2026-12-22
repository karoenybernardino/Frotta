import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { diasEntre, somarDias } from "@/lib/alertas/alertas";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { situacaoPrazo } from "@/lib/ocorrencias/ocorrencias";
import { clienteSessao } from "@/lib/supabase/servidor";
import { decidirRecursoLai, prorrogarPedidoLai, registrarPedidoLai, registrarRecursoLai, responderPedidoLai } from "@/lib/transparencia/acoes";
import { CANAIS, DECISOES, PRAZO_RECORRER, PRAZO_RECURSO, prazoLai } from "@/lib/transparencia/regras";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Pedidos de acesso à informação · FROTTA" };

export default async function Lai() {
  await exigirPapel("gestor_geral", "controle_interno");
  const supabase = (await clienteSessao())!;
  const [pedidos, recursos] = await Promise.all([
    supabase.from("pedidos_lai").select("*").order("recebido_em", { ascending: false }).limit(100),
    supabase.from("recursos_lai").select("*").order("criado_em", { ascending: false }).limit(200),
  ]);
  const { data, error } = pedidos;
  if (error || recursos.error) throw new Error("Não foi possível carregar os pedidos.");
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Pedidos de acesso à informação" texto="Lei 12.527/2011: responda em até 20 dias, com mais 10 se justificar. Entregue os dados sem CPF, CNH e outros dados pessoais.">
        <div className="flex flex-wrap gap-2">
          <Link href="/relatorios?rel=custo" className={LINK_NORMAL}>
            Custo por veículo
          </Link>
          <Link href="/relatorios?rel=ociosos" className={LINK_NORMAL}>
            Ociosos
          </Link>
        </div>
      </Cabecalho>
      <Painel aria-labelledby="t-novo" className="grid gap-4 p-5">
        <h2 id="t-novo" className="text-lg">
          Registrar pedido
        </h2>
        <Formulario acao={registrarPedidoLai} botao="Registrar" limpar>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Campo rotulo="Nome de quem pede" name="solicitante" required minLength={3} maxLength={80} />
            <Escolha rotulo="Por onde chegou" name="canal" required>
              {Object.entries(CANAIS).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="E-mail ou endereço para a resposta" name="contato" required maxLength={120} />
            <Campo rotulo="Assunto" name="assunto" required minLength={8} maxLength={120} />
            <Campo rotulo="Recebido em" name="recebido" type="date" max={dia} defaultValue={dia} required />
            <Campo rotulo="O que o cidadão pede" name="descricao" required minLength={15} maxLength={1000} dica="A lei não permite exigir o motivo do pedido." />
          </div>
        </Formulario>
      </Painel>
      {data.length === 0 && <p className="text-muted">Nenhum pedido registrado.</p>}
      {data.map((p) => {
        const limite = somarDias(p.recebido_em, prazoLai(!!p.prorrogacao));
        const s = situacaoPrazo(diasEntre(dia, limite));
        const rec = recursos.data.find((r) => r.pedido_id === p.id);
        const prazoRec = rec && situacaoPrazo(diasEntre(dia, somarDias(rec.recebido_em, PRAZO_RECURSO)));
        return (
          <Painel key={p.id} aria-label={p.assunto} className="grid gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg">{p.assunto}</h2>
              {p.decisao ? <Situacao nivel="ok" texto={DECISOES[p.decisao as keyof typeof DECISOES]} /> : <Situacao nivel={s.nivel} texto={s.rotulo} />}
            </div>
            <p className="text-xs text-muted">
              {p.protocolo ? `${p.protocolo}. ` : ""}
              {p.solicitante}, {p.documento ? `documento ${p.documento}, ` : ""}
              {CANAIS[p.canal as keyof typeof CANAIS]}, {p.contato}. Recebido em {br(p.recebido_em)}, prazo {br(limite)}.
            </p>
            <p className="break-words">{p.descricao}</p>
            {p.prorrogacao && <p className="text-xs">Prorrogado: {p.prorrogacao}</p>}
            {p.decisao ? (
              <p className="break-words">
                Resposta: {p.resposta} {p.fundamento ? `Fundamento: ${p.fundamento}. ` : ""}
                {p.recurso_aviso}
              </p>
            ) : (
              <>
                <details>
                  <summary className="cursor-pointer underline" aria-label={`Responder: ${p.assunto}`}>
                    Responder
                  </summary>
                  <Formulario acao={responderPedidoLai} botao="Registrar resposta">
                    <input type="hidden" name="id" value={p.id} />
                    <Escolha rotulo="Decisão" name="decisao" required>
                      {Object.entries(DECISOES).map(([k, r]) => (
                        <option key={k} value={k}>
                          {r}
                        </option>
                      ))}
                    </Escolha>
                    <Campo rotulo="Resposta ao cidadão" name="resposta" required minLength={15} maxLength={2000} />
                    <Campo rotulo="Fundamento legal do que foi negado" name="fundamento" maxLength={300} />
                  </Formulario>
                </details>
                {!p.prorrogacao && (
                  <details>
                    <summary className="cursor-pointer underline" aria-label={`Prorrogar: ${p.assunto}`}>
                      Prorrogar
                    </summary>
                    <Formulario acao={prorrogarPedidoLai} botao="Prorrogar 10 dias" variante="normal">
                      <input type="hidden" name="id" value={p.id} />
                      <Campo rotulo="Justificativa" name="justificativa" required minLength={15} maxLength={500} />
                    </Formulario>
                  </details>
                )}
              </>
            )}
            {rec ? (
              <div className="grid gap-2 border-t border-border pt-3">
                <h3 className="font-semibold">Recurso</h3>
                {rec.decisao ? <Situacao nivel="ok" texto={DECISOES[rec.decisao as keyof typeof DECISOES]} /> : <Situacao nivel={prazoRec!.nivel} texto={prazoRec!.rotulo} />}
                <p className="text-xs text-muted">
                  Ciência em {br(rec.ciencia_em)}, recurso em {br(rec.recebido_em)}
                  {diasEntre(rec.ciencia_em, rec.recebido_em) > PRAZO_RECORRER ? " (fora do prazo de 10 dias)" : ""}. Autoridade: {rec.autoridade}.
                </p>
                <p className="break-words">{rec.texto}</p>
                {rec.decisao ? (
                  <p className="break-words">Decisão: {rec.resposta}</p>
                ) : (
                  <details>
                    <summary className="cursor-pointer underline" aria-label={`Decidir o recurso: ${p.assunto}`}>
                      Decidir o recurso
                    </summary>
                    <p className="text-xs text-muted">Quem respondeu ao pedido não pode decidir.</p>
                    <Formulario acao={decidirRecursoLai} botao="Registrar decisão">
                      <input type="hidden" name="id" value={rec.id} />
                      <Escolha rotulo="Decisão do recurso" name="decisao" required>
                        {Object.entries(DECISOES).map(([k, r]) => (
                          <option key={k} value={k}>
                            {r}
                          </option>
                        ))}
                      </Escolha>
                      <Campo rotulo="Justificativa" name="resposta" required minLength={15} maxLength={2000} />
                    </Formulario>
                  </details>
                )}
              </div>
            ) : (
              p.decisao && (
                <details>
                  <summary className="cursor-pointer underline" aria-label={`Registrar recurso: ${p.assunto}`}>
                    Registrar recurso
                  </summary>
                  <Formulario acao={registrarRecursoLai} botao="Registrar recurso" variante="normal">
                    <input type="hidden" name="id" value={p.id} />
                    <Campo rotulo="Cidadão soube da resposta em" name="ciencia" type="date" max={dia} required />
                    <Campo rotulo="Recurso recebido em" name="recebido" type="date" max={dia} defaultValue={dia} required />
                    <Campo rotulo="Texto do recurso" name="texto" required minLength={15} maxLength={2000} />
                    <Campo rotulo="Autoridade que decide" name="autoridade" required minLength={3} maxLength={120} />
                  </Formulario>
                </details>
              )
            )}
          </Painel>
        );
      })}
    </>
  );
}
