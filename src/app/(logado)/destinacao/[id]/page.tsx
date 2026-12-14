import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { br, um } from "@/lib/frota/comum";
import { FINALIDADES, MOTIVOS_BAIXA } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Documentos } from "@/ui/Documentos";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Destinação · FROTTA" };

export default async function Destinacao({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirSessao();
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const { data: d, error } = await (await clienteSessao())!
    .from("destinacoes")
    .select("*, veiculos(placa, marca, modelo), unidades_orcamentarias(codigo, nome, orgaos(codigo, nome)), baixas(id, data, motivo, odometro)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar a destinação.");
  if (!d) notFound();
  const v = d.veiculos as { placa: string | null; marca: string; modelo: string };
  const u = d.unidades_orcamentarias as { codigo: string; nome: string; orgaos: { codigo: string; nome: string } };
  const b = um(d.baixas as { id: string; data: string; motivo: string; odometro: number }[]);
  const gestor = pessoa.papeis.includes("gestor_geral");

  return (
    <>
      <Cabecalho titulo={`Destinação de ${v.placa ?? v.modelo}`} texto={`${v.marca} ${v.modelo} · ${d.exercicio}`}>
        <Link href="/destinacao" className={LINK_NORMAL}>
          Voltar
        </Link>
        <Link href={`/veiculos/${d.veiculo_id}?aba=destinacao`} className={LINK_NORMAL}>
          Ver veículo
        </Link>
      </Cabecalho>
      <Painel aria-label="Dados da destinação" className="grid gap-1 p-5">
        <p>
          {u.orgaos.codigo}.{u.codigo} {u.nome} ({u.orgaos.nome})
        </p>
        <p>
          Desde {br(d.data_inclusao)}, {FINALIDADES[d.finalidade as keyof typeof FINALIDADES]}, {d.odometro.toLocaleString("pt-BR")} km.
        </p>
        {b && (
          <p className="font-semibold">
            Baixa em {br(b.data)}: {MOTIVOS_BAIXA[b.motivo as keyof typeof MOTIVOS_BAIXA]}, {b.odometro.toLocaleString("pt-BR")} km.
          </p>
        )}
      </Painel>
      <Documentos dono="destinacao" donoId={id} podeGerar={gestor} titulo="Termo de destinação" />
      {b && <Documentos dono="baixa" donoId={b.id} podeGerar={gestor} titulo="Termo de baixa" />}
      <Anexos dono="destinacao" donoId={id} podeEnviar={gestor} />
      <Historico ids={b ? [id, b.id] : [id]} />
    </>
  );
}
