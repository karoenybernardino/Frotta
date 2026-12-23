import { carregarTimbrado } from "@/lib/documentos/emitir";
import { entidadeDoPortal } from "@/lib/portal/dados";
import { clienteServico } from "@/lib/supabase/servidor";

// O brasão é a única imagem do armazenamento que sai sem login, e só com o portal ligado.
export async function GET(_: Request, { params }: { params: Promise<{ cnpj: string }> }) {
  const entidade = await entidadeDoPortal((await params).cnpj);
  const servico = clienteServico();
  const brasao = entidade && servico ? (await carregarTimbrado(entidade.id, servico))?.brasao : undefined;
  if (!brasao) return new Response(null, { status: 404 });
  return new Response(brasao.bytes as BodyInit, { headers: { "content-type": brasao.tipo, "x-content-type-options": "nosniff" } });
}
