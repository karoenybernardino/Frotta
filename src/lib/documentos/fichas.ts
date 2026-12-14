import "server-only";
// Texto de cada ficha em PDF. Cada parte da frota acrescenta o seu tipo de dono.
import { precosEmTexto, TIPOS_FORNECEDOR } from "@/lib/frota/apoio";
import { br } from "@/lib/frota/comum";
import { TIPOS_DOC } from "@/lib/sim/dominios";
import type { clienteSessao } from "@/lib/supabase/servidor";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
type Ficha = { titulo: string; paragrafos: string[] } | null;

async function fornecedor(supabase: Banco, id: string): Promise<Ficha> {
  const [f, contratos] = await Promise.all([
    supabase.from("fornecedores").select("*").eq("id", id).maybeSingle(),
    supabase.from("contratos").select("numero, inicio, fim, precos").eq("fornecedor_id", id).order("inicio"),
  ]);
  if (!f.data) return null;
  const d = f.data;
  return {
    titulo: `Ficha do fornecedor ${d.nome}`.slice(0, 200),
    paragrafos: [
      `Tipo: ${TIPOS_FORNECEDOR[d.tipo as keyof typeof TIPOS_FORNECEDOR]}`,
      `${TIPOS_DOC[d.tipo_doc as "1" | "2"]}: ${d.documento}`,
      `Contato: ${d.contato || "não informado"}. Telefone: ${d.telefone || "não informado"}. E-mail: ${d.email || "não informado"}.`,
      `Situação: ${d.ativo ? "ativo" : "desativado"}`,
      ...(d.observacao ? [`Observações: ${d.observacao}`] : []),
      ...(contratos.data ?? []).map((c) => `Contrato ${c.numero}: de ${br(c.inicio)} a ${br(c.fim)}. ${precosEmTexto(c.precos)}.`),
    ],
  };
}

export const FICHAS = { fornecedor };
export type DonoFicha = keyof typeof FICHAS;
