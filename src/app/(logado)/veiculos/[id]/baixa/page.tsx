import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { darBaixa } from "@/lib/frota/acoes-destinacao";
import { br, um } from "@/lib/frota/comum";
import { esquemaBaixa, motivosDe } from "@/lib/frota/destinacao";
import { unidadesDoAno } from "@/lib/frota/opcoes";
import { FINALIDADES, MOTIVOS_BAIXA, VINCULACOES } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Opcoes } from "@/ui/Opcoes";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Baixa na destinação · FROTTA" };

type Destinacao = {
  id: string;
  data_inclusao: string;
  odometro: number;
  exercicio: number;
  unidades_orcamentarias: { nome: string };
  baixas: { id: string }[];
};

export default async function Baixa({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await exigirPapel("gestor_geral");
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const pedido = await searchParams;
  const supabase = (await clienteSessao())!;
  const [veiculo, destinacoes] = await Promise.all([
    supabase.from("veiculos_situacao").select("placa, marca, modelo, vinculacao, ultima_leitura").eq("id", id).maybeSingle(),
    supabase
      .from("destinacoes")
      .select("id, data_inclusao, odometro, exercicio, unidades_orcamentarias(nome), baixas(id)")
      .eq("veiculo_id", id)
      .order("exercicio", { ascending: false })
      .order("data_inclusao", { ascending: false }),
  ]);
  if (veiculo.error || destinacoes.error) throw new Error("Não foi possível carregar o veículo.");
  const v = veiculo.data;
  if (!v) notFound();
  const linhas = destinacoes.data as unknown as Destinacao[];
  const ativas = linhas.filter((d) => !um(d.baixas) && d.exercicio === linhas[0]?.exercicio);
  const d = ativas.find((a) => a.id === pedido.destinacao) ?? ativas[0];

  const cabecalho = (
    <Cabecalho
      titulo="Baixa na destinação"
      texto={`${v.placa ?? "Sem placa"} · ${v.marca} ${v.modelo}. ${VINCULACOES[v.vinculacao as keyof typeof VINCULACOES]}. Última leitura: ${v.ultima_leitura.toLocaleString("pt-BR")} km.`}
    >
      <Link href={`/veiculos/${id}`} className={LINK_NORMAL}>
        Cancelar
      </Link>
    </Cabecalho>
  );
  if (!d) {
    return (
      <>
        {cabecalho}
        <Painel className="p-5">
          <p className="text-muted">Este veículo não tem destinação ativa.</p>
        </Painel>
      </>
    );
  }

  const unidades = await unidadesDoAno(supabase, d.exercicio);
  const conferir = pedido.motivo ? esquemaBaixa.safeParse({ ...pedido, destinacao_id: d.id }) : null;
  const confirmado = conferir?.success ? conferir.data : null;

  return (
    <>
      {cabecalho}
      <Painel aria-label="Destinação atual" className="p-5 text-[13px]">
        Atual: {d.unidades_orcamentarias.nome}, desde {br(d.data_inclusao)} ({d.odometro.toLocaleString("pt-BR")} km).
      </Painel>

      {confirmado ? (
        <Painel aria-labelledby="t-confirmar" className="grid gap-4 p-5">
          <h2 id="t-confirmar" className="text-lg">Confirmar a baixa?</h2>
          <ul className="grid gap-1">
            <li>Motivo: {MOTIVOS_BAIXA[confirmado.motivo]}</li>
            <li>
              Data: {br(confirmado.data)}, com {confirmado.odometro.toLocaleString("pt-BR")} km
            </li>
            {confirmado.nova_uo && <li>Nova unidade: {unidades.find((u) => u.id === confirmado.nova_uo)?.nome}</li>}
            {confirmado.nova_finalidade && <li>Nova finalidade: {FINALIDADES[confirmado.nova_finalidade]}</li>}
          </ul>
          <p className="text-[13px] text-muted">A baixa não é apagada depois: um erro se corrige com novo registro.</p>
          <Formulario acao={darBaixa} botao="Dar baixa">
            {Object.entries(confirmado).map(([nome, valor]) => (
              <input key={nome} type="hidden" name={nome} value={valor ?? ""} />
            ))}
          </Formulario>
          <Link href={`/veiculos/${id}/baixa?destinacao=${d.id}`} className={LINK_NORMAL}>
            Revisar
          </Link>
        </Painel>
      ) : (
        <Painel aria-label="Dados da baixa" className="p-5">
          <form method="get" className="grid gap-4">
            <input type="hidden" name="destinacao" value={d.id} />
            {conferir?.error && (
              <p role="alert" className="text-[13px] font-semibold text-erro">
                {conferir.error.issues[0]!.message}
              </p>
            )}
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Escolha rotulo="Motivo" name="motivo" required defaultValue="">
                <Opcoes lista={motivosDe(v.vinculacao)} />
              </Escolha>
              <Campo rotulo="Data da baixa" name="data" type="date" required min={d.data_inclusao} max={hoje()} />
              <Campo rotulo="Hodômetro na baixa (km)" name="odometro" required inputMode="numeric" maxLength={6} />
              <Escolha rotulo="Nova unidade (mudança de unidade)" name="nova_uo" defaultValue="">
                <Opcoes lista={unidades.map((u) => [u.id, u.nome] as const)} vazio="Não muda" />
              </Escolha>
              <Escolha rotulo="Nova finalidade (mudança de finalidade)" name="nova_finalidade" defaultValue="">
                <Opcoes lista={Object.entries(FINALIDADES)} vazio="Não muda" />
              </Escolha>
            </div>
            <Botao type="submit" variante="destaque">
              Conferir baixa
            </Botao>
          </form>
        </Painel>
      )}
    </>
  );
}
