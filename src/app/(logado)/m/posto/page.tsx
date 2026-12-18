import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { diaHoraLocal } from "@/lib/uso/uso";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Presenca } from "./Presenca";

export const metadata: Metadata = { title: "Estou no posto · FROTTA" };

const SITUACAO = { dentro: "no posto", fora: "longe do posto", sem_posicao: "sem posição" } as const;

export default async function Posto() {
  await exigirPapel("motorista");
  const supabase = (await clienteSessao())!;
  const [postos, minhas] = await Promise.all([supabase.rpc("postos_da_entidade"), supabase.rpc("minhas_presencas")]);
  if (postos.error || minhas.error) throw new Error("Não foi possível carregar os postos.");
  const lista = (minhas.data ?? []) as { id: string; posto: string; situacao: keyof typeof SITUACAO; distancia_m: number | null; registrada_em: string }[];

  return (
    <>
      <Cabecalho titulo="Estou no posto" texto="Toque quando estiver no posto, antes de abastecer. Serve de prova de que o veículo esteve lá.">
        <Link href="/m" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="m-presenca">
        <h2 id="m-presenca" className="border-b border-border p-4 text-lg">
          Registrar presença
        </h2>
        <Presenca postos={(postos.data ?? []) as { id: string; nome: string }[]} />
      </Painel>
      <Painel aria-labelledby="m-presencas">
        <h2 id="m-presencas" className="border-b border-border p-4 text-lg">
          Minhas presenças
        </h2>
        {lista.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {lista.map((p) => (
              <li key={p.id} className="grid gap-1 p-4">
                <span className="font-semibold">
                  {p.posto}, {diaHoraLocal(p.registrada_em)}
                </span>
                <span>{p.distancia_m === null ? SITUACAO[p.situacao] : `${SITUACAO[p.situacao]}, a ${p.distancia_m} m`}</span>
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </>
  );
}
