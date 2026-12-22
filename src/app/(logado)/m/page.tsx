import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { registrarCiencia } from "@/lib/privacidade/acoes";
import { VERSAO, avisoLocalizacao } from "@/lib/privacidade/politica";
import { Botao } from "@/ui/Botao";
import { somarDias } from "@/lib/alertas/alertas";
import { hoje } from "@/lib/entidade/regras";
import { CRITERIOS, nota, perda, type LinhaScore } from "@/lib/score/score";
import { clienteSessao } from "@/lib/supabase/servidor";
import { diaHoraLocal } from "@/lib/uso/uso";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { LimparFilas } from "@/ui/LimparFilas";
import { Painel } from "@/ui/Painel";
import { Rastreio } from "./Rastreio";

export const metadata: Metadata = { title: "Hoje · FROTTA" };

export default async function Hoje() {
  const pessoa = await exigirPapel("motorista");
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const [viagem, agenda, cadastro, score, entidade, dono, ciente] = await Promise.all([supabase.rpc("minha_viagem"), supabase.rpc("minha_agenda"), supabase.rpc("meu_cadastro"), supabase.rpc("score_motoristas", { p_de: somarDias(dia, -90), p_ate: dia }),
    supabase.from("entidades").select("nome, cnpj").eq("id", pessoa.entidadeId!).maybeSingle(),
    supabase.from("encarregados").select("email").maybeSingle(),
    supabase.from("ciencias").select("id").eq("usuario_id", pessoa.id).eq("tipo", "localizacao").eq("versao", VERSAO).maybeSingle(),
  ]);
  if (viagem.error || agenda.error || cadastro.error || score.error || entidade.error || dono.error || ciente.error) throw new Error("Não foi possível carregar o seu dia.");
  const v = (viagem.data ?? [])[0] as { veiculo: string; saida_em: string; odometro_saida: number } | undefined;
  const eu = (cadastro.data ?? [])[0] as { nome: string } | undefined;
  const itens = (agenda.data ?? []) as { id: string; veiculo: string; inicio: string; fim: string; destino: string; passageiros: number }[];

  const minha = (score.data as LinhaScore[])[0];
  const politica = `/privacidade/${entidade.data?.cnpj ?? ""}`;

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
          <a href={politica} className={LINK_NORMAL}>
            Privacidade
          </a>
        </div>
      </Cabecalho>
      {!ciente.data && (
        <Painel aria-labelledby="m-aviso" className="grid gap-3 p-5">
          <h2 id="m-aviso" className="text-lg">
            Sua localização na viagem
          </h2>
          <p>{avisoLocalizacao(entidade.data?.nome ?? "a entidade", dono.data?.email)}</p>
          <form action={registrarCiencia.bind(null, "localizacao")}>
            <Botao type="submit" variante="destaque">
              Estou ciente
            </Botao>
          </form>
        </Painel>
      )}
      {/* A posição só sai do aparelho depois de o aviso ter sido visto. */}
      {!v ? <LimparFilas /> : ciente.data && <Rastreio pessoa={pessoa.id} saidaEm={v.saida_em} politica={politica} />}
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
      {minha && (
        <Painel aria-labelledby="m-score" className="grid gap-2 p-5">
          <h2 id="m-score" className="text-lg">
            Sua nota: {nota(minha)} de 100
          </h2>
          <p className="text-muted">Últimos 90 dias. Começa em 100 e cada ocorrência tira pontos.</p>
          <ul>
            {CRITERIOS.map((c) => (
              <li key={c.chave}>
                {c.nome}: {minha[c.chave]}, menos {perda(minha, c)} pontos
              </li>
            ))}
          </ul>
        </Painel>
      )}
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
