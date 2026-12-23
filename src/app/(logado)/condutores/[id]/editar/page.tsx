import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarCondutor } from "@/lib/condutores/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { opcoes } from "@/lib/uso/dados";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposCondutor } from "../../CamposCondutor";

export const metadata: Metadata = { title: "Editar condutor · FROTTA" };

export default async function EditarCondutor({ params }: { params: Promise<{ id: string }> }) {
  await exigirPapel("gestor_geral");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = (await clienteSessao())!;
  const { data: c, error } = await supabase
    .from("condutores")
    .select("id, unidade_id, usuario_id, nome, matricula, vinculo, cnh_categoria, primeira_habilitacao, cnh_validade, cursos, ativo")
    .eq("id", id)
    .is("excluido_em", null)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar o condutor.");
  if (!c) notFound();
  // Para editar é preciso ver os documentos completos: a consulta fica na trilha.
  const { data: docs, error: erroDocs } = await supabase.rpc("ver_documentos_condutor", { p_id: id });
  const d = docs?.[0] as { cpf: string; rg: string; cnh_numero: string } | undefined;
  if (erroDocs || !d) throw new Error("Não foi possível carregar os documentos do condutor.");
  const { unidades, usuarios } = await opcoes();
  return (
    <>
      <Cabecalho titulo={`Editar ${c.nome}`} texto="Os documentos completos foram abertos para editar; essa consulta fica registrada.">
        <Link href={`/condutores/${id}`} className={LINK_NORMAL}>
          Voltar à ficha
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          Dados do condutor
        </h2>
        <Formulario acao={salvarCondutor} botao="Salvar alterações" variante="destaque">
          <CamposCondutor
            unidades={unidades}
            usuarios={usuarios}
            v={{
              id, unidade: c.unidade_id, nome: c.nome, matricula: c.matricula, vinculo: c.vinculo, cpf: d.cpf, rg: d.rg, cnh: d.cnh_numero,
              categoria: c.cnh_categoria, primeira: c.primeira_habilitacao, validade: c.cnh_validade, usuario: c.usuario_id ?? "", ativo: c.ativo ? "sim" : "nao", cursos: c.cursos,
            }}
          />
        </Formulario>
      </Painel>
    </>
  );
}
