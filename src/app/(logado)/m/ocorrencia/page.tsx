import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { diaHoraLocal } from "@/lib/uso/uso";
import { TIPOS_OCORRENCIA } from "@/lib/movel/fila";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Fila } from "./Fila";

export const metadata: Metadata = { title: "Registrar ocorrência · FROTTA" };

export default async function Ocorrencia() {
  await exigirPapel("motorista");
  const supabase = (await clienteSessao())!;
  const [viagem, passadas] = await Promise.all([supabase.rpc("minha_viagem"), supabase.rpc("minhas_ocorrencias")]);
  if (viagem.error || passadas.error) throw new Error("Não foi possível carregar a ocorrência.");
  const veiculos = ((viagem.data ?? []) as { veiculo_id: string; veiculo: string }[]).map((v) => ({ id: v.veiculo_id, rotulo: v.veiculo }));
  const lista = (passadas.data ?? []) as { id: string; veiculo: string; tipo: keyof typeof TIPOS_OCORRENCIA; descricao: string; ocorreu_em: string }[];

  return (
    <>
      <Cabecalho titulo="Registrar ocorrência" texto="Vale para o veículo que está com você. Sem sinal, o aparelho guarda e envia depois, com a hora de agora.">
        <Link href="/m" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      {veiculos.length === 0 && <p className="text-muted">Você não está com nenhum veículo agora. Se a viagem acabou há pouco e o envio ficou pendente, ele ainda é aceito.</p>}
      <Fila veiculos={veiculos} />
      <Painel aria-labelledby="m-enviadas">
        <h2 id="m-enviadas" className="border-b border-border p-4 text-lg">
          Já enviadas
        </h2>
        {lista.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {lista.map((o) => (
              <li key={o.id} className="grid gap-1 p-4">
                <span className="font-semibold">
                  {TIPOS_OCORRENCIA[o.tipo]}, {o.veiculo}, {diaHoraLocal(o.ocorreu_em)}
                </span>
                <span>{o.descricao}</span>
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </>
  );
}
