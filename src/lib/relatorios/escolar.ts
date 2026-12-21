import "server-only";
import { custosRotas } from "@/lib/escolar/dados";
import { FONTES, porAluno, porKm, resumoEscolar } from "@/lib/escolar/regras";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { decimal2 } from "@/lib/painel/painel";
import type { clienteSessao } from "@/lib/supabase/servidor";
import type { Relatorio } from "./dados";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

const valor = (n: number | null) => (n === null ? "sem dado" : decimal2(n));

// Rotas, alunos, km e custo por aluno. Sem nome de criança.
export async function relatorioEscolar(supabase: Banco, f: { de: string; mes: string }): Promise<Relatorio | null> {
  const linhas = await custosRotas(supabase, f.de, f.mes);
  if (!linhas) return null;
  const total = resumoEscolar(linhas);
  return {
    titulo: "Transporte escolar",
    texto: f.de === f.mes ? nomeMes(f.mes) : `${nomeMes(f.de)} a ${nomeMes(f.mes)}`,
    cabecalho: ["Rota", "Escola", "Fonte", "Alunos", "Km", "Custo", "Por aluno", "Por km"],
    numericas: [3, 4, 5, 6, 7],
    linhas: linhas.map((l) => [l.rota, l.escola, FONTES[l.fonte], String(l.alunos), String(l.km), decimal2(l.custo), valor(porAluno(l)), valor(porKm(l))]),
    total: ["Total", "", "", String(total.alunos), "", decimal2(total.custo), valor(total.porAluno), ""],
    nota: "Combustível, manutenção e locação do veículo, divididos entre as rotas dele pelos km por dia. Sem o custo do motorista. Alunos de hoje.",
  };
}
