import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { diaHoraLocal } from "@/lib/uso/uso";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Rastreio } from "./Rastreio";

export const metadata: Metadata = { title: "Hoje · FROTTA" };

export default async function Hoje() {
  await exigirPapel("motorista");
  const supabase = (await clienteSessao())!;
  const [viagem, agenda, cadastro] = await Promise.all([supabase.rpc("minha_viagem"), supabase.rpc("minha_agenda"), supabase.rpc("meu_cadastro")]);
  if (viagem.error || agenda.error || cadastro.error) throw new Error("Não foi possível carregar o seu dia.");
  const v = (viagem.data ?? [])[0] as { veiculo: string; saida_em: string; odometro_saida: number } | undefined;
  const eu = (cadastro.data ?? [])[0] as { nome: string } | undefined;
  const itens = (agenda.data ?? []) as { id: string; veiculo: string; inicio: string; fim: string; destino: string; passageiros: number }[];

  return (
    <>
      <Cabecalho titulo="Hoje" texto={eu ? `Olá, ${eu.nome.split(" ")[0]}.` : "Você ainda não tem cadastro de motorista. Procure o gestor."}>
        <div className="flex flex-wrap gap-2">
          <Link href="/m/ocorrencia" className={v ? LINK_PRINCIPAL : LINK_NORMAL}>
            Registrar ocorrência
          </Link>
          <Link href="/m/posto" className={LINK_NORMAL}>
            Estou no posto
          </Link>
          <Link href="/m/cadastro" className={LINK_NORMAL}>
            Meu cadastro
          </Link>
        </div>
      </Cabecalho>
      {v && <Rastreio />}
      <Painel aria-labelledby="m-viagem" className="grid gap-2 p-5">
        <h2 id="m-viagem" className="text-lg">
          Viagem em curso
        </h2>
        {v ? (
          <p>
            {v.veiculo}. Saiu {diaHoraLocal(v.saida_em)} com {v.odometro_saida.toLocaleString("pt-BR")} km. A entrada é registrada na garagem.
          </p>
        ) : (
          <p className="text-muted">Nenhum veículo com você agora. A saída é registrada na garagem.</p>
        )}
      </Painel>
      <Painel aria-labelledby="m-agenda">
        <h2 id="m-agenda" className="border-b border-border p-4 text-lg">
          Minhas reservas
        </h2>
        {itens.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma reserva para os próximos 3 dias.</p>
        ) : (
          <ul className="divide-y divide-border">
            {itens.map((a) => (
              <li key={a.id} className="grid gap-1 p-4">
                <span className="font-semibold">{a.veiculo}</span>
                <span>
                  {diaHoraLocal(a.inicio)} até {diaHoraLocal(a.fim)}, para {a.destino}, {a.passageiros} {a.passageiros === 1 ? "passageiro" : "passageiros"}.
                </span>
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </>
  );
}
