import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { entregar, naoAchou } from "@/lib/anexos/entrega";
import { clienteSessao } from "@/lib/supabase/servidor";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await exigirSessao();
  const { id } = await params;
  if (!z.guid().safeParse(id).success) return naoAchou();
  const { data } = await (await clienteSessao())!
    .from("documentos")
    .select("caminho, protocolo, versao")
    .eq("id", id)
    .maybeSingle();
  return data?.caminho ? entregar(data.caminho, "application/pdf", `${data.protocolo}-v${data.versao}.pdf`) : naoAchou();
}
