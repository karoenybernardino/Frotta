import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarVeiculo } from "@/lib/frota/acoes-veiculo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Formulario } from "@/ui/Formulario";
import { CamposVeiculo } from "../../CamposVeiculo";

export const metadata: Metadata = { title: "Editar veículo · FROTTA" };

export default async function EditarVeiculo({ params }: { params: Promise<{ id: string }> }) {
  await exigirPapel("gestor_geral");
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const { data: v, error } = await (await clienteSessao())!.from("veiculos").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("Não foi possível carregar o veículo.");
  if (!v) notFound();
  return (
    <>
      <Cabecalho titulo={`Editar ${v.placa ?? v.modelo}`} texto="Toda mudança fica na trilha de auditoria.">
        <Link href={`/veiculos/${id}`} className={LINK_NORMAL}>
          Cancelar
        </Link>
      </Cabecalho>
      <Formulario acao={salvarVeiculo} botao="Salvar mudanças">
        <input type="hidden" name="id" value={id} />
        <CamposVeiculo v={v} />
      </Formulario>
    </>
  );
}
