import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { salvarCessao } from "@/lib/frota/acoes-contratos";
import { situacaoVigencia } from "@/lib/frota/apoio";
import { br } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Documentos } from "@/ui/Documentos";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { CamposCessao } from "../CamposCessao";

export const metadata: Metadata = { title: "Termo de cessão · FROTTA" };

export default async function Cessao({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirSessao();
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = (await clienteSessao())!;
  const [termo, anexos, documentos] = await Promise.all([
    supabase.from("cessoes").select("*, veiculos(placa, marca, modelo)").eq("id", id).maybeSingle(),
    supabase.from("anexos").select("id").eq("dono_id", id),
    supabase.from("documentos").select("id").eq("dono_id", id),
  ]);
  if (termo.error) throw new Error("Não foi possível carregar o termo.");
  const c = termo.data;
  if (!c) notFound();
  const v = c.veiculos as { placa: string | null; marca: string; modelo: string };
  const gestor = pessoa.papeis.includes("gestor_geral");

  return (
    <>
      <Cabecalho titulo={`Cessão ${c.numero}`} texto={`${v.placa ?? "Sem placa"} · ${v.marca} ${v.modelo} · ${c.quem_cedeu}`}>
        <Link href="/cedidos" className={LINK_NORMAL}>
          Voltar
        </Link>
        <Link href={`/veiculos/${c.veiculo_id}`} className={LINK_NORMAL}>
          Ver veículo
        </Link>
      </Cabecalho>
      <Painel aria-label="Vigência" className="flex flex-wrap items-center gap-3 p-5">
        <span>
          {br(c.inicio)} a {br(c.fim_previsto)}
        </span>
        <Situacao {...situacaoVigencia(c.fim_previsto, hoje())} />
        {gestor && (
          <Link href={`/veiculos/${c.veiculo_id}/baixa`} className={LINK_NORMAL}>
            Dar baixa
          </Link>
        )}
      </Painel>
      {gestor && (
        <Painel aria-labelledby="t-dados" className="grid gap-4 p-5">
          <h2 id="t-dados" className="text-lg">Dados do termo</h2>
          <Formulario acao={salvarCessao} botao="Salvar mudanças" variante="normal">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="veiculo_id" value={c.veiculo_id} />
            <CamposCessao c={c} />
          </Formulario>
        </Painel>
      )}
      <Anexos dono="cessao" donoId={id} podeEnviar={gestor} />
      <Documentos dono="cessao" donoId={id} podeGerar={gestor} />
      <Historico ids={[id, ...(anexos.data ?? []).map((a) => a.id), ...(documentos.data ?? []).map((d) => d.id)]} />
    </>
  );
}
