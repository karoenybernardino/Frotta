import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { br } from "@/lib/frota/comum";
import { CATEGORIAS_PECA } from "@/lib/ocorrencias/ocorrencias";
import { decimal2 } from "@/lib/painel/painel";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Ficha da peça · FROTTA" };

export default async function Peca({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "fiscal_contrato", "controle_interno", "administrador");
  const { id } = await params;
  const supabase = (await clienteSessao())!;
  const [peca, movimentos] = await Promise.all([
    supabase.from("pecas").select("*").eq("id", id).maybeSingle(),
    supabase.from("movimentos_peca").select("id, quantidade, data, valor_unitario, nota_fiscal, retirado_por, ordens_servico(numero), fornecedores(nome)").eq("peca_id", id).order("criado_em", { ascending: false }).limit(200),
  ]);
  if (peca.error || !peca.data) notFound();
  if (movimentos.error) throw new Error("Não foi possível carregar os movimentos.");
  const p = peca.data;

  return (
    <>
      <Cabecalho titulo={p.nome} texto={`Código ${p.codigo}. ${CATEGORIAS_PECA[p.categoria as keyof typeof CATEGORIAS_PECA]}. ${p.local || "Local não informado"}.`}>
        <Link href="/pecas" className={LINK_NORMAL}>
          Ver estoque
        </Link>
      </Cabecalho>
      <Tabela
        titulo="Movimentos"
        colunas={["Dia", "Movimento", "Quantidade"]}
        vazio="Nenhum movimento ainda."
        linhas={movimentos.data.map((m) => {
          const os = (m.ordens_servico as unknown as { numero: string } | null)?.numero;
          const fornecedor = (m.fornecedores as unknown as { nome: string } | null)?.nome;
          return {
            id: m.id,
            celulas: [
              br(m.data),
              Number(m.quantidade) > 0 ? `Entrada pela nota ${m.nota_fiscal}, ${fornecedor ?? ""}, R$ ${decimal2(m.valor_unitario!)} cada` : `Saída na OS ${os ?? ""}, retirada por ${m.retirado_por}`,
              decimal2(m.quantidade),
            ],
          };
        })}
      />
      <Anexos dono="peca" donoId={p.id} podeEnviar={pessoa.papeis.includes("gestor_geral")} />
    </>
  );
}
