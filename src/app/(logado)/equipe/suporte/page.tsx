import type { Metadata } from "next";
import Link from "next/link";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { um } from "@/lib/frota/comum";
import { SITUACOES_CHAMADO, URGENCIAS, protocoloChamado } from "@/lib/suporte/suporte";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Suporte ao vivo · FROTTA" };

export default async function SuporteEquipe() {
  await exigirEquipe();
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase
    .from("chamados")
    .select("id, numero, assunto, urgencia, situacao, atualizado_em, entidades(nome)")
    .neq("situacao", "encerrado")
    .order("atualizado_em")
    .limit(200);
  if (error) throw new Error("Não foi possível carregar os chamados.");
  const nome = (x: unknown) => um(x as { nome: string } | { nome: string }[] | null)?.nome;

  return (
    <>
      <Cabecalho titulo="Suporte ao vivo" texto="Chamados abertos dos clientes. Os mais antigos aparecem primeiro. A lista se atualiza sozinha." />
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Em aberto
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nada por aqui.</p>
        ) : (
          <ul>
            {data.map((c) => {
              const [nivel, rotulo] = SITUACOES_CHAMADO[c.situacao as keyof typeof SITUACOES_CHAMADO];
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4 text-[13px] last:border-0">
                  <Link href={`/equipe/suporte/${c.id}`} className="underline">
                    {protocoloChamado(c.numero)}: {c.assunto}
                  </Link>
                  <span className="flex items-center gap-3">
                    <span>{nome(c.entidades)}</span>
                    <span className="text-muted">{URGENCIAS[c.urgencia as keyof typeof URGENCIAS]}</span>
                    <Situacao nivel={nivel} texto={rotulo} />
                    <span className="text-muted tabular-nums">{dataHora(c.atualizado_em)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Painel>
    </>
  );
}
