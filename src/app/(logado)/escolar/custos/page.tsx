import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { custosRotas, moduloEscolar } from "@/lib/escolar/dados";
import { FONTES, PAPEIS_ESCOLAR, porAluno, porKm, resumoEscolar } from "@/lib/escolar/regras";
import { mesPedido, nomeMes } from "@/lib/fechamento/fechamento";
import { decimal2 } from "@/lib/painel/painel";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Exportar } from "@/ui/Exportar";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Custo por rota e por aluno · FROTTA" };

const reais = (n: number | null) => (n === null ? "sem dado" : `R$ ${decimal2(n)}`);

// T72: custo do mês por rota, separado pela fonte do recurso.
export default async function Custos({ searchParams }: { searchParams: Promise<{ mes?: string; fonte?: string }> }) {
  const pessoa = await exigirPapel(...PAPEIS_ESCOLAR);
  const supabase = (await clienteSessao())!;
  const p = await searchParams;
  const mes = mesPedido(p.mes, hoje());
  if (!(await moduloEscolar(supabase, pessoa.entidadeId!))) {
    return (
      <>
        <Cabecalho titulo="Custo por rota e por aluno" texto="Combustível, manutenção e locação de cada rota." />
        <p role="status" className="font-semibold">O módulo Escolar e pacientes está desligado para a sua entidade.</p>
      </>
    );
  }
  const todas = await custosRotas(supabase, mes, mes);
  if (!todas) throw new Error("Não foi possível calcular o custo das rotas.");
  const fonte = p.fonte && Object.hasOwn(FONTES, p.fonte) ? p.fonte : "";
  const linhas = todas.filter((l) => !fonte || l.fonte === fonte);
  const r = resumoEscolar(linhas);
  const comMes = `mes=${mes.slice(0, 4)}-${mes.slice(4)}`;

  return (
    <>
      <Cabecalho titulo="Custo por rota e por aluno" texto="Combustível, manutenção e locação de cada rota, separados pela fonte do recurso: próprio, FUNDEB ou PNATE.">
        <Exportar consulta={`rel=escolar&${comMes}`} />
      </Cabecalho>
      <dl className="grid gap-3 min-[600px]:grid-cols-4">
        {[["Custo no mês", reais(r.custo)], ["Alunos transportados", r.alunos], ["Custo por aluno", reais(r.porAluno)], ["Rota mais cara por aluno", r.maisCara ?? "sem dado"]].map(([rotulo, v]) => (
          <div key={rotulo} className="salta rounded-[14px] border border-border bg-surface p-4">
            <dt className="text-xs text-muted">{rotulo}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <nav aria-label="Fonte" className="flex flex-wrap gap-2 print:hidden">
        {[["", "Todas as fontes"], ...Object.entries(FONTES)].map(([k, rotulo]) => (
          <Link key={k} href={`/escolar/custos?${comMes}&fonte=${k}`} aria-current={k === fonte ? "true" : undefined} className={`${LINK_NORMAL} aria-[current=true]:bg-surface-2 aria-[current=true]:underline`}>
            {rotulo}
          </Link>
        ))}
      </nav>
      <Tabela
        titulo={`Rotas em ${nomeMes(mes)}`}
        colunas={["Rota", "Fonte", "Alunos", "Km", "Custo", "Por aluno", "Por km"]}
        vazio="Nenhuma rota ativa nesta fonte."
        linhas={linhas.map((l) => ({
          id: l.rota_id,
          celulas: [l.rota, FONTES[l.fonte], l.alunos, l.km.toLocaleString("pt-BR"), reais(l.custo), reais(porAluno(l)), reais(porKm(l))],
        }))}
      />
      <p className="text-xs text-muted">Custo do veículo no mês, dividido entre as rotas dele pelos km por dia. Sem o custo do motorista. Alunos de hoje.</p>
    </>
  );
}
