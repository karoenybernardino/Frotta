import "server-only";
// Relatórios da Etapa 9c: preço pago × ANP e score de motoristas.
import { comparar, porcento, type LinhaPreco } from "@/lib/anp/anp";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { COMBUSTIVEIS } from "@/lib/sim/dominios";
import { fimDoMes, inicioDoMes } from "@/lib/gestao/dados";
import { decimal2 } from "@/lib/painel/painel";
import { CRITERIOS, nivel, nota, type LinhaScore } from "@/lib/score/score";
import type { clienteSessao } from "@/lib/supabase/servidor";
import type { Relatorio } from "./dados";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
type Periodo = { de: string; mes: string; secretaria: string };

const periodo = (f: Periodo) => (f.de === f.mes ? nomeMes(f.mes) : `${nomeMes(f.de)} a ${nomeMes(f.mes)}`);
const janela = (f: Periodo) => ({ p_de: inicioDoMes(f.de), p_ate: fimDoMes(f.mes) });

export async function relatorioPrecos(supabase: Banco, f: Periodo): Promise<Relatorio | null> {
  const r = await supabase.rpc("preco_anp", janela(f));
  if (r.error) return null;
  return {
    titulo: "Preço pago × ANP",
    texto: `Preço médio por semana, posto e combustível, ${periodo(f)}.`,
    cabecalho: ["Semana de", "Posto", "Combustível", "Litros", "Preço pago (R$)", "ANP (R$)", "Referência", "Diferença", "Situação"],
    numericas: [3, 4, 5],
    linhas: (r.data as LinhaPreco[]).map((l) => {
      const c = comparar(l);
      return [br(l.semana), l.posto, COMBUSTIVEIS[l.combustivel as keyof typeof COMBUSTIVEIS] ?? l.combustivel, decimal2(l.litros), decimal2(l.preco),
        l.anp === null ? "" : decimal2(l.anp), l.nivel === "municipio" ? "ANP no município" : l.nivel === "estado" ? "ANP no estado" : "",
        c.diferenca === null ? "" : porcento(c.diferenca), c.texto];
    }),
    nota: "Margem antes do alerta: 10% sobre a ANP do município, 15% sobre a do estado. Semana da ANP: domingo a sábado.",
  };
}

export async function relatorioScore(supabase: Banco, f: Periodo): Promise<Relatorio | null> {
  const r = await supabase.rpc("score_motoristas", janela(f));
  if (r.error) return null;
  const ls = (r.data as LinhaScore[]).filter((l) => !f.secretaria || l.secretaria === f.secretaria).sort((a, b) => nota(b) - nota(a) || a.nome.localeCompare(b.nome));
  return {
    titulo: "Score de motoristas",
    texto: `De ${periodo(f)}${f.secretaria ? `, ${f.secretaria}` : ""}.`,
    cabecalho: ["Motorista", "Secretaria", "Score", "Nível", ...CRITERIOS.map((c) => c.nome)],
    numericas: [2, ...CRITERIOS.map((_, i) => 4 + i)],
    linhas: ls.map((l) => [l.nome, l.secretaria, String(nota(l)), nivel(nota(l)).texto, ...CRITERIOS.map((c) => String(l[c.chave]))]),
    nota: `Começa em 100. ${CRITERIOS.map((c) => `${c.nome}: ${c.peso} por ocorrência, até ${c.teto}`).join("; ")}. Serve para orientar, não para punir.`,
  };
}
