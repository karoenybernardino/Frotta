import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { tratarPedido } from "@/lib/caixa/acoes";
import { ACOES_MOVIMENTO, PRIORIDADES, SITUACOES, TIPOS } from "@/lib/caixa/caixa";
import { br, um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Documentos } from "@/ui/Documentos";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Pedido · FROTTA" };

type Nome = { nome: string } | { nome: string }[] | null;

export default async function Pedido({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirSessao();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = (await clienteSessao())!;
  const [{ data: p, error }, movimentos, { data: recebe }, pessoas] = await Promise.all([
    supabase
      .from("pedidos")
      .select("*, de:usuarios!pedidos_de_id_entidade_id_fkey(nome), para:usuarios!pedidos_para_id_entidade_id_fkey(nome), unidade:unidades!pedidos_para_unidade_id_entidade_id_fkey(nome), veiculos(placa, modelo)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("pedido_movimentos").select("id, acao, comentario, criado_em, de:usuarios!pedido_movimentos_de_id_entidade_id_fkey(nome), para:usuarios!pedido_movimentos_para_id_entidade_id_fkey(nome)").eq("pedido_id", id).order("criado_em"),
    supabase.from("pedidos").select("id").eq("id", id).eq("para_id", pessoa.id).maybeSingle(),
    supabase.from("usuarios").select("id, nome").eq("ativo", true).order("nome"),
  ]);
  if (error || movimentos.error || pessoas.error) throw new Error("Não foi possível carregar o pedido.");
  if (!p) notFound();

  // Quem recebe: a pessoa escolhida, ou quem é da secretaria (o banco confere de novo ao tratar).
  const comigo = !!recebe || (p.para_id === null && p.situacao !== "concluido");
  const [nivel, rotulo] = SITUACOES[p.situacao as keyof typeof SITUACOES];
  const aberto = p.situacao !== "concluido";
  const veiculo = um(p.veiculos as { placa: string | null; modelo: string } | { placa: string | null; modelo: string }[] | null);
  const nome = (x: unknown) => um(x as Nome)?.nome ?? "";

  return (
    <>
      <Cabecalho titulo={`Pedido ${String(p.numero).padStart(4, "0")}/${p.ano}`} texto={`${TIPOS[p.tipo as keyof typeof TIPOS]}: ${p.assunto}`}>
        <Link href="/caixa" className={LINK_NORMAL}>
          Voltar à caixa
        </Link>
      </Cabecalho>

      <Painel aria-labelledby="t-pedido" className="grid gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="t-pedido" className="text-lg">
            Dados do pedido
          </h2>
          <Situacao nivel={nivel} texto={rotulo} />
        </div>
        <dl className="grid gap-3 text-[13px] min-[700px]:grid-cols-3">
          <div>
            <dt className="text-muted">De</dt>
            <dd>{nome(p.de)}</dd>
          </div>
          <div>
            <dt className="text-muted">Com</dt>
            <dd>{nome(p.para) || `Secretaria ${nome(p.unidade)}`}</dd>
          </div>
          <div>
            <dt className="text-muted">Prioridade</dt>
            <dd>{PRIORIDADES[p.prioridade as keyof typeof PRIORIDADES]}</dd>
          </div>
          <div>
            <dt className="text-muted">Prazo</dt>
            <dd>{p.prazo ? br(p.prazo) : "Sem prazo"}</dd>
          </div>
          <div>
            <dt className="text-muted">Precisa até</dt>
            <dd>{p.precisa_ate ? br(p.precisa_ate) : "-"}</dd>
          </div>
          <div>
            <dt className="text-muted">Veículo</dt>
            <dd>{veiculo ? (veiculo.placa ?? veiculo.modelo) : "Nenhum"}</dd>
          </div>
        </dl>
        <p className="text-[13px]">{p.detalhes}</p>
      </Painel>

      {comigo && aberto && (
        <Painel aria-labelledby="t-fazer" className="grid gap-3 p-5">
          <h2 id="t-fazer" className="text-lg">
            O que fazer
          </h2>
          <Formulario acao={tratarPedido} botao="Registrar" variante="destaque">
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Escolha rotulo="Ação" name="acao" required>
                <option value="">Escolha</option>
                <option value="analisar">Analisar (assumir)</option>
                <option value="despachar">Despachar</option>
                <option value="devolver">Devolver a quem enviou</option>
                <option value="concluir">Concluir</option>
              </Escolha>
              <Escolha rotulo="Despachar para" name="para" dica="Só para a ação Despachar.">
                <option value="">Escolha</option>
                {pessoas.data
                  .filter((u) => u.id !== pessoa.id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nome}
                    </option>
                  ))}
              </Escolha>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="comentario" className="text-xs font-semibold">
                  Comentário
                </label>
                <input id="comentario" name="comentario" maxLength={500} className="min-h-[42px] rounded-[10px] border border-border-forte bg-surface px-3" />
                <p className="text-xs text-muted">Devolver e concluir pedem um comentário.</p>
              </div>
            </div>
          </Formulario>
        </Painel>
      )}

      <Painel aria-labelledby="t-hist">
        <h2 id="t-hist" className="border-b border-border p-4 text-lg">
          Histórico
        </h2>
        <ol className="grid gap-0">
          {movimentos.data.map((m) => (
            <li key={m.id} className="border-b border-border p-4 text-[13px] last:border-0">
              <span className="font-semibold">{nome(m.de)}</span> {ACOES_MOVIMENTO[m.acao as keyof typeof ACOES_MOVIMENTO].toLowerCase()}
              {nome(m.para) && m.acao !== "analisando" ? ` para ${nome(m.para)}` : ""}. <span className="text-muted">{dataHora(m.criado_em)}</span>
              {m.comentario && <p className="mt-1">{m.comentario}</p>}
            </li>
          ))}
        </ol>
      </Painel>

      <Documentos dono="pedido" donoId={id} podeGerar titulo="Documento do pedido (PDF)" />
      <Anexos dono="pedido" donoId={id} podeEnviar={aberto} />
    </>
  );
}
