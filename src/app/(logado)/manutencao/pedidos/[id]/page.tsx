import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { um } from "@/lib/frota/comum";
import { cancelarPedidoServico, escolherCotacao } from "@/lib/requisicoes/acoes";
import { menorValor, SITUACAO_COTACAO, URGENCIAS } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Pedido de serviço · FROTTA" };

const reais = (v: string | number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default async function PedidoServico({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "administrador");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = (await clienteSessao())!;
  const [pedido, cotacoes] = await Promise.all([
    supabase.from("pedidos_servico").select("*").eq("id", id).maybeSingle(),
    supabase.from("cotacoes_servico").select("id, situacao, valor, prazo_dias, observacao, orcado_em, concluido_em, fornecedores(nome)").eq("pedido_id", id).order("valor", { nullsFirst: false }),
  ]);
  if (pedido.error || cotacoes.error) throw new Error("Não foi possível carregar o pedido.");
  if (!pedido.data) notFound();
  const p = pedido.data;
  const pode = pessoa.papeis.some((x) => x === "gestor_geral" || x === "responsavel_transporte");
  const menor = menorValor(cotacoes.data.map((c) => (c.situacao === "orcada" ? Number(c.valor) : null)));

  return (
    <>
      <Cabecalho titulo={`Pedido ${String(p.numero).padStart(4, "0")}/${p.ano}`} texto={`${p.veiculo_resumo} · ${URGENCIAS[p.urgencia as keyof typeof URGENCIAS]}`}>
        <Link href="/manutencao/pedidos" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-prob" className="grid gap-2 p-5">
        <h2 id="t-prob" className="text-lg">
          Problema
        </h2>
        <p>{p.descricao}</p>
        <p className="text-xs text-muted">Criado em {dataHora(p.criado_em)}</p>
        {p.motivo_escolha && <p className="text-[13px]">Motivo da escolha: {p.motivo_escolha}</p>}
        {p.motivo_cancelamento && <p className="text-[13px]">Cancelado: {p.motivo_cancelamento}</p>}
      </Painel>

      <Painel aria-labelledby="t-cot">
        <h2 id="t-cot" className="border-b border-border p-4 text-lg">
          Orçamentos lado a lado
        </h2>
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de orçamentos">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Oficina</th>
                <th scope="col">Valor</th>
                <th scope="col">Prazo</th>
                <th scope="col">Observação</th>
                <th scope="col">Situação</th>
                {p.situacao === "aberta" && pode && <th scope="col">Escolher</th>}
              </tr>
            </thead>
            <tbody>
              {cotacoes.data.map((c) => {
                const [nivel, rotulo] = SITUACAO_COTACAO[c.situacao as keyof typeof SITUACAO_COTACAO];
                const maisCaro = c.valor != null && menor != null && Number(c.valor) > menor;
                return (
                  <tr key={c.id}>
                    <td>{um(c.fornecedores as { nome: string } | { nome: string }[] | null)?.nome}</td>
                    <td className="tabular-nums">{c.valor != null ? reais(c.valor) : "-"}</td>
                    <td className="tabular-nums">{c.prazo_dias != null ? `${c.prazo_dias} dias` : "-"}</td>
                    <td>{c.observacao || "-"}</td>
                    <td>
                      <Situacao nivel={nivel} texto={c.concluido_em ? "Serviço concluído" : rotulo} />
                    </td>
                    {p.situacao === "aberta" && pode && (
                      <td>
                        {c.situacao === "orcada" ? (
                          <Formulario acao={escolherCotacao} botao="Escolher" variante="normal">
                            <input type="hidden" name="cotacao" value={c.id} />
                            <Campo rotulo={maisCaro ? "Motivo (obrigatório: não é o menor valor)" : "Motivo (opcional)"} name="motivo" maxLength={300} required={maisCaro} />
                          </Formulario>
                        ) : (
                          "-"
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

      {p.situacao === "aberta" && pode && (
        <Painel aria-labelledby="t-canc" className="grid gap-4 p-5">
          <h2 id="t-canc" className="text-lg">
            Cancelar pedido
          </h2>
          <Formulario acao={cancelarPedidoServico} botao="Cancelar pedido" variante="normal">
            <input type="hidden" name="id" value={p.id} />
            <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} />
          </Formulario>
        </Painel>
      )}
    </>
  );
}
