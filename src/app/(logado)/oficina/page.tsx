import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { concluirServico, orcarServico } from "@/lib/requisicoes/acoes";
import { SITUACAO_COTACAO, URGENCIAS } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Oficina · FROTTA" };

type Pedido = { id: string; ano: number; numero: number; veiculo_resumo: string; descricao: string; urgencia: string; criado_em: string };

export default async function Oficina() {
  await exigirPapel("oficina");
  const supabase = (await clienteSessao())!;
  const [cotacoes, pedidos] = await Promise.all([
    supabase.from("cotacoes_servico").select("id, pedido_id, situacao, valor, prazo_dias, concluido_em").order("criado_em", { ascending: false }).limit(200),
    supabase.from("pedidos_servico").select("id, ano, numero, veiculo_resumo, descricao, urgencia, criado_em").limit(200),
  ]);
  if (cotacoes.error || pedidos.error) throw new Error("Não foi possível carregar os pedidos.");
  const porId = new Map((pedidos.data as Pedido[]).map((p) => [p.id, p]));
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Pedidos de orçamento" texto="Orce os pedidos que a prefeitura enviou. Se a sua oficina for escolhida, conclua o serviço aqui." />
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Pedidos
        </h2>
        {cotacoes.data.length === 0 ? (
          <p className="p-5 text-muted">Nenhum pedido para esta oficina.</p>
        ) : (
          <ul className="grid gap-4 p-4">
            {cotacoes.data.map((c) => {
              const p = porId.get(c.pedido_id);
              const [nivel, rotulo] = SITUACAO_COTACAO[c.situacao as keyof typeof SITUACAO_COTACAO];
              return (
                <li key={c.id} className="grid gap-3 rounded-[10px] border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      Pedido {p ? `${String(p.numero).padStart(4, "0")}/${p.ano}` : ""} · {p?.veiculo_resumo}
                    </p>
                    <Situacao nivel={nivel} texto={c.concluido_em ? "Serviço concluído" : rotulo} />
                  </div>
                  {p && (
                    <p className="text-[14px]">
                      {p.descricao} <span className="text-muted">({URGENCIAS[p.urgencia as keyof typeof URGENCIAS]}, pedido em {dataHora(p.criado_em)})</span>
                    </p>
                  )}
                  {c.valor != null && (
                    <p className="text-[13px] text-muted">
                      Seu orçamento: R$ {c.valor} em {c.prazo_dias} dias.
                    </p>
                  )}
                  {(c.situacao === "pedida" || c.situacao === "orcada") && (
                    <Formulario acao={orcarServico} botao={c.situacao === "pedida" ? "Enviar orçamento" : "Atualizar orçamento"} variante="principal">
                      <input type="hidden" name="cotacao" value={c.id} />
                      <div className="grid gap-4 min-[700px]:grid-cols-3">
                        <Campo rotulo="Valor (R$)" name="valor" inputMode="decimal" required />
                        <Campo rotulo="Prazo (dias)" name="prazo" inputMode="numeric" required />
                        <Campo rotulo="Observação (opcional)" name="observacao" maxLength={300} />
                      </div>
                    </Formulario>
                  )}
                  {c.situacao === "escolhida" && !c.concluido_em && (
                    <Formulario acao={concluirServico} botao="Concluir serviço" variante="principal">
                      <input type="hidden" name="cotacao" value={c.id} />
                      <Campo rotulo="Data da conclusão" name="data" type="date" max={dia} defaultValue={dia} required />
                    </Formulario>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Painel>
    </>
  );
}
