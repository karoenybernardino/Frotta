import type { Metadata } from "next";
import Link from "next/link";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { br, um } from "@/lib/frota/comum";
import { empresa, pendencias } from "@/lib/privacidade/politica";
import { limpezaEmAlerta } from "@/lib/movel/posicoes";
import { URGENCIAS, protocoloChamado } from "@/lib/suporte/suporte";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Painel · FROTTA" };

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
type Resumo = { clientes_ativos: number; veiculos: number; chamados_abertos: number; faturas_atrasadas: number; recebido_mes: number; a_vencer: number };

export default async function PainelEquipe() {
  const pessoa = await exigirEquipe();
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const [resumo, chamados, atrasadas, limpeza, clientes, encarregados] = await Promise.all([
    supabase.rpc("painel_equipe"),
    supabase.from("chamados").select("id, numero, assunto, urgencia, entidades(nome)").neq("situacao", "encerrado").order("atualizado_em").limit(5),
    // Só o financeiro e o administrador leem faturas: para os outros a lista vem vazia, sem erro.
    supabase.from("faturas").select("id, vencimento, valor, entidades(nome)").eq("situacao", "aberta").lt("vencimento", dia).order("vencimento").limit(5),
    supabase.from("limpezas_posicoes").select("executada_em, apagadas, ok").order("executada_em", { ascending: false }).limit(1),
    supabase.from("entidades").select("id, nome").eq("situacao", "ativa").order("nome").limit(1000),
    supabase.from("encarregados").select("entidade_id").limit(1000),
  ]);
  if (resumo.error || chamados.error || atrasadas.error || limpeza.error || clientes.error || encarregados.error) throw new Error("Não foi possível carregar o painel.");
  const r = resumo.data as Resumo;
  const ultima = limpeza.data[0];
  const alerta = limpezaEmAlerta(ultima);
  const semEncarregado = clientes.data.filter((c) => !encarregados.data.some((e) => e.entidade_id === c.id)).map((c) => c.nome);
  const faltas = [...pendencias(empresa()), ...(semEncarregado.length ? [`Sem encarregado de dados: ${semEncarregado.join(", ")}.`] : [])];
  const nome = (x: unknown) => um(x as { nome: string } | { nome: string }[] | null)?.nome;
  const veFinanceiro = pessoa.papelEquipe === "administrador" || pessoa.papelEquipe === "financeiro";

  const cartoes: [string, string][] = [
    ["Clientes ativos", String(r.clientes_ativos)],
    ["Veículos atendidos", String(r.veiculos)],
    ["Chamados abertos", String(r.chamados_abertos)],
    ...(veFinanceiro ? ([["Recebido no mês", reais.format(r.recebido_mes)], ["A vencer", reais.format(r.a_vencer)], ["Notas em atraso", String(r.faturas_atrasadas)]] as [string, string][]) : []),
  ];

  return (
    <>
      <Cabecalho titulo="Painel" texto={`O que precisa de nós hoje, ${br(dia)}.`} />
      <ul className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-3">
        {cartoes.map(([rotulo, valor]) => (
          <li key={rotulo} className="salta min-w-0 rounded-[14px] border border-border bg-surface p-4">
            <span className="block text-xs text-muted">{rotulo}</span>
            <span className="block font-titulo text-2xl tabular-nums">{valor}</span>
          </li>
        ))}
      </ul>
      <Painel aria-labelledby="t-atencao">
        <h2 id="t-atencao" className="border-b border-border p-4 text-lg">
          Precisa de atenção
        </h2>
        {chamados.data.length === 0 && atrasadas.data.length === 0 ? (
          <p className="p-5 text-muted">Nada por aqui.</p>
        ) : (
          <ul>
            {chamados.data.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-2 border-b border-border p-4 text-[13px] last:border-0">
                <Link href={`/equipe/suporte/${c.id}`} className="underline">
                  Chamado {protocoloChamado(c.numero)}: {c.assunto}
                </Link>
                <span>
                  {nome(c.entidades)}, {URGENCIAS[c.urgencia as keyof typeof URGENCIAS]}
                </span>
              </li>
            ))}
            {atrasadas.data.map((f) => (
              <li key={f.id} className="flex flex-wrap justify-between gap-2 border-b border-border p-4 text-[13px] last:border-0">
                <Link href="/equipe/faturamento?situacao=em_atraso" className="underline">
                  Nota em atraso desde {br(f.vencimento)}
                </Link>
                <span>
                  {nome(f.entidades)}, {reais.format(Number(f.valor))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Painel>
      <Painel aria-labelledby="t-limpeza" className="grid gap-1 p-4 text-[13px]">
        <h2 id="t-limpeza" className="text-lg">
          Limpeza das posições com mais de 90 dias
        </h2>
        <p>
          {ultima ? `Última execução: ${dataHora(ultima.executada_em)}, ${ultima.ok ? `${ultima.apagadas} apagadas` : "com falha"}.` : "Nunca rodou."}
        </p>
        {alerta && (
          <p role="alert" className="font-semibold text-erro">
            A limpeza não roda com sucesso há mais de 48 horas. Confira o agendamento no banco.
          </p>
        )}
      </Painel>
      {faltas.length > 0 && (
        <Painel aria-labelledby="t-privacidade" className="grid gap-1 p-4 text-[13px]">
          <h2 id="t-privacidade" className="text-lg">
            Política de privacidade ainda em rascunho
          </h2>
          <ul className="list-disc pl-5">
            {faltas.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </Painel>
      )}
      <p className="text-xs text-muted">Atualizado em {dataHora(new Date().toISOString())}.</p>
    </>
  );
}
