import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { cancelarTransferencia, confirmarTransferencia } from "@/lib/condutores/acoes";
import { COMBUSTIVEL_NIVEL, ITENS, SITUACOES_TRANSFERENCIA, TIPOS_TRANSFERENCIA } from "@/lib/condutores/condutores";
import { br, um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { nomeVeiculo } from "@/lib/uso/dados";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Documentos } from "@/ui/Documentos";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Termo de transferência · FROTTA" };

export default async function Termo({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirSessao();
  const gestor = pessoa.papeis.includes("gestor_geral");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: t, error } = await (await clienteSessao())!
    .from("transferencias")
    .select("*, veiculos(placa, modelo), de:unidades!transferencias_de_unidade_id_entidade_id_fkey(nome), para:unidades!transferencias_para_unidade_id_entidade_id_fkey(nome), recebedor:usuarios!transferencias_recebedor_id_entidade_id_fkey(nome)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar o termo.");
  if (!t) notFound();
  const nome = (x: unknown) => um(x as { nome: string } | { nome: string }[] | null)?.nome ?? "";
  const [nivel, rotulo] = SITUACOES_TRANSFERENCIA[t.situacao as keyof typeof SITUACOES_TRANSFERENCIA];
  const souQuemRecebe = t.recebedor_id === pessoa.id;

  return (
    <>
      <Cabecalho titulo={`Termo ${String(t.numero).padStart(4, "0")}/${t.ano}`} texto={`${nomeVeiculo(um(t.veiculos as never))}: de ${nome(t.de)} para ${nome(t.para)}, em ${br(t.data)}.`}>
        <Link href="/transferencias" className={LINK_NORMAL}>
          Todos os termos
        </Link>
      </Cabecalho>

      <Painel aria-labelledby="t-termo" className="grid gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="t-termo" className="text-lg">
            O termo
          </h2>
          <Situacao nivel={nivel} texto={rotulo} />
        </div>
        <dl className="grid gap-3 text-[13px] min-[700px]:grid-cols-3">
          <div>
            <dt className="text-muted">Tipo</dt>
            <dd>
              {TIPOS_TRANSFERENCIA[t.tipo as keyof typeof TIPOS_TRANSFERENCIA]}
              {t.volta_em ? `, volta em ${br(t.volta_em)}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Ato que autoriza</dt>
            <dd>{t.ato}</dd>
          </div>
          <div>
            <dt className="text-muted">Quem recebe</dt>
            <dd>{nome(t.recebedor)}</dd>
          </div>
          <div>
            <dt className="text-muted">Hodômetro</dt>
            <dd className="tabular-nums">{t.odometro.toLocaleString("pt-BR")} km</dd>
          </div>
          <div>
            <dt className="text-muted">Tanque</dt>
            <dd>{COMBUSTIVEL_NIVEL[t.combustivel as keyof typeof COMBUSTIVEL_NIVEL]}</dd>
          </div>
          <div>
            <dt className="text-muted">Itens entregues</dt>
            <dd>{t.itens.map((k: string) => ITENS[k as keyof typeof ITENS]).join(", ") || "Nenhum"}</dd>
          </div>
        </dl>
        <p className="text-[13px]">
          <span className="font-semibold">Avarias:</span> {t.avarias}
        </p>
        <p className="text-[13px]">
          <span className="font-semibold">Motivo:</span> {t.motivo}
        </p>
        {t.recebido_em && <p className="text-[13px]">Recebimento confirmado em {dataHora(t.recebido_em)}.</p>}
        {t.cancelado_motivo && <p className="text-[13px]">Cancelado: {t.cancelado_motivo}</p>}
        <p className="text-xs text-muted">A destinação do veículo à secretaria nova continua em Destinação e baixa.</p>
      </Painel>

      {souQuemRecebe && t.situacao === "aguardando" && (
        <Painel aria-labelledby="t-confirmar" className="grid gap-3 p-5">
          <h2 id="t-confirmar" className="text-lg">
            Confirmar o recebimento
          </h2>
          <p className="text-[13px] text-muted">Confirme só depois de conferir o veículo, o hodômetro, o tanque e os itens acima.</p>
          <Formulario acao={confirmarTransferencia} botao="Confirmar que recebi" variante="destaque">
            <input type="hidden" name="id" value={id} />
          </Formulario>
        </Painel>
      )}

      {gestor && t.situacao === "aguardando" && (
        <Painel aria-labelledby="t-cancelar" className="grid gap-3 p-5">
          <h2 id="t-cancelar" className="text-lg">
            Cancelar o termo
          </h2>
          <Formulario acao={cancelarTransferencia} botao="Cancelar termo" variante="normal">
            <input type="hidden" name="id" value={id} />
            <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} dica="Mínimo de 10 letras." />
          </Formulario>
        </Painel>
      )}

      <Documentos dono="transferencia" donoId={id} podeGerar={t.situacao !== "cancelada"} titulo="Termo em PDF" />
      <Anexos dono="transferencia" donoId={id} podeEnviar={t.situacao !== "cancelada" && (gestor || souQuemRecebe)} />
      <Historico ids={[id]} />
    </>
  );
}
